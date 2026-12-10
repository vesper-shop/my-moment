import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { z } from "zod";
import app from "../../../../worker";
import { assets, memoryCaches, memoryKv, TestHTMLRewriter } from "./bindings";

const runtime = vi.hoisted(() => ({ waitUntil: vi.fn<(promise: Promise<unknown>) => void>() }));

vi.mock("cloudflare:workers", () => ({ waitUntil: runtime.waitUntil }));
vi.mock("@resvg/resvg-wasm/index_bg.wasm", () => ({ default: {} }));
vi.mock("@resvg/resvg-wasm", () => ({
  initWasm: async () => {},
  Resvg: class {
    free() {}
    render() {
      return { asPng: () => new Uint8Array([137, 80, 78, 71]), free: () => {} };
    }
  },
}));

const day = (iso: string) => Date.parse(iso);
const vesperPhoto = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  width: 1200,
  height: 800,
  takenAt: day("2026-05-01T08:00:00Z"),
  geo: { lat: 55.95, lng: -3.19 },
  entryId: `entry-${id}`,
  caption: "Edinburgh\n\nCastle <at> dusk",
  tags: ["travel", "scotland"],
  occurredAt: day("2026-05-02T08:00:00Z"),
  visibility: "public",
  thumbHash: "AQID",
  ...overrides,
});

const vesper = {
  pages: [
    {
      photos: [vesperPhoto("p1"), vesperPhoto("secret", { visibility: "private" })],
      next: "older",
    },
    {
      photos: [vesperPhoto("p2", { takenAt: null, caption: "Lake", tags: ["travel"], geo: null })],
      next: null,
    },
  ],
  workspace: "owner",
  crop: true,
};

const json = (value: unknown, status = 200) => Response.json(value, { status });
const bytes = (type: string) =>
  new Response(new Uint8Array([255, 216, 255]), { headers: { "content-type": type } });

async function route(input: string | URL | Request, init: RequestInit = {}) {
  const url = new URL(input instanceof Request ? input.url : input);
  const auth = new Headers(init.headers).get("authorization");
  if (url.origin === "https://noted-this.date") {
    if (url.pathname === "/api/photos")
      return json(url.searchParams.get("before") === "older" ? vesper.pages[1] : vesper.pages[0]);
    if (url.pathname.startsWith("/api/photos/")) return bytes("image/jpeg");
    if (url.pathname === "/.well-known/oauth-authorization-server/api/auth")
      return json({
        authorization_endpoint: "https://noted-this.date/oauth/authorize",
        token_endpoint: "https://noted-this.date/oauth/token",
        registration_endpoint: "https://noted-this.date/oauth/register",
      });
    if (url.pathname === "/oauth/register") return json({ client_id: "client" });
    if (url.pathname === "/oauth/token") return json({ access_token: "visitor-token" });
    if (url.pathname === "/api/workspace") {
      const id = auth === "Bearer vesper-token" ? "owner" : vesper.workspace;
      return json({
        workspace: { id, handle: "yiming" },
        profile: { name: "Yiming", image: null },
      });
    }
  }
  if (url.hostname === "open.spotify.com")
    return json({ title: "Calm", thumbnail_url: "https://i.scdn.co/cover.jpg" });
  if (url.hostname === "api.mapbox.com") return bytes("image/png");
  if (url.pathname.startsWith("/cdn-cgi/image/"))
    return vesper.crop ? bytes("image/jpeg") : new Response("no", { status: 502 });
  if (url.hostname === "fonts.googleapis.com")
    return new Response("@font-face { src: url(https://fonts.gstatic.com/font.ttf) }");
  if (url.hostname === "fonts.gstatic.com") return bytes("font/ttf");
  return new Response(`Unexpected ${url.href}`, { status: 599 });
}

let kv = memoryKv();
let caches = memoryCaches();
const env = (overrides: Record<string, unknown> = {}) => ({
  MOMENT_CACHE: kv,
  VESPER_TOKEN: "vesper-token",
  ASSETS: assets(),
  ...overrides,
});
const executionCtx = { waitUntil: runtime.waitUntil, passThroughOnException: () => {}, props: {} };
const request = (path: string, overrides: Record<string, unknown> = {}) =>
  app.request(`https://moment.example${path}`, {}, env(overrides), executionCtx);

const itemsSchema = z.object({
  items: z.array(z.looseObject({ id: z.string(), name: z.string() })),
});
const pageSchema = z.object({
  photos: z.array(z.looseObject({ id: z.string() })),
  nextCursor: z.string().nullable(),
});
const read = async <Schema extends z.ZodType>(schema: Schema, path: string) =>
  schema.parse(await (await request(path)).json());

async function connect() {
  const location = (await request("/api/vesper/connect")).headers.get("location");
  if (location === null) throw new Error("Expected an OAuth redirect");
  return new URL(location);
}

beforeEach(() => {
  kv = memoryKv();
  caches = memoryCaches();
  vesper.workspace = "owner";
  vesper.crop = true;
  runtime.waitUntil.mockReset();
  vi.stubGlobal("fetch", vi.fn(route));
  vi.stubGlobal("caches", caches);
  vi.stubGlobal("HTMLRewriter", TestHTMLRewriter);
});

describe("photo API", () => {
  it("reports health", async () => {
    await expect((await request("/api/health")).json()).resolves.toMatchObject({ ok: true });
  });

  it("lists only public Vesper photos across pages", async () => {
    const body = await read(
      pageSchema.extend({ total: z.number(), tags: z.array(z.unknown()) }),
      "/api/gallery",
    );
    expect(body.photos.map((photo) => photo.id)).toEqual(["p2", "p1"]);
    expect(body.total).toBe(2);
    expect(body.tags).toContainEqual({ name: "travel", count: 2 });
    expect(body.photos[1]).toMatchObject({
      title: "Edinburgh",
      description: "Castle <at> dusk",
      thumbHash: "010203",
      url: "/api/photos/p1/original",
    });
    expect(body.photos[0]).not.toHaveProperty("geo");
  });

  it("serves cached photos and refreshes them in the background when stale", async () => {
    await request("/api/atlas");
    const fetches = vi.mocked(fetch).mock.calls.length;
    await request("/api/atlas");
    expect(vi.mocked(fetch).mock.calls.length).toBe(fetches);
    expect(runtime.waitUntil).not.toHaveBeenCalled();
    await kv.put("vesper:photos", JSON.stringify([]), { metadata: { at: 0 } });
    await expect((await request("/api/atlas")).json()).resolves.toEqual({ photos: [] });
    expect(runtime.waitUntil).toHaveBeenCalledOnce();
  });

  it("rejects invalid list queries", async () => {
    for (const path of ["/api/gallery?limit=0", "/api/photos?fromDate=2026-02-30"]) {
      expect((await request(path)).status).toBe(400);
    }
    for (const path of ["/api/gallery?cursor=***", "/api/photos?cursor=***"]) {
      await expect((await request(path)).json()).resolves.toEqual({ error: "Invalid cursor." });
    }
  });

  it("pages photos and finds a single photo", async () => {
    const page = await read(pageSchema, "/api/photos?limit=1");
    expect(page.photos).toHaveLength(1);
    expect(page.nextCursor).toEqual(expect.any(String));
    expect((await request("/api/photos/p1")).status).toBe(200);
    expect((await request("/api/photos/secret")).status).toBe(404);
  });

  it("proxies images only for public photos through the edge cache", async () => {
    const image = await request("/api/photos/p1/thumb");
    expect(image.headers.get("cache-control")).toContain("immutable");
    expect(runtime.waitUntil).toHaveBeenCalled();
    expect((await request("/api/photos/secret/original")).status).toBe(404);
  });

  it("counts tags", async () => {
    await expect((await request("/api/tags")).json()).resolves.toMatchObject({
      tags: expect.arrayContaining([{ name: "scotland", count: 1 }]),
    });
  });
});

describe("collection API", () => {
  it("lists and finds haul, wishlist and media items", async () => {
    for (const kind of ["haul", "wish"]) {
      const { items } = await read(itemsSchema, `/api/${kind}`);
      expect(items.length).toBeGreaterThan(0);
      expect((await request(`/api/${kind}/${items[0].id}`)).status).toBe(200);
      expect((await request(`/api/${kind}/missing`)).status).toBe(404);
    }
    const { items } = await read(
      z.object({ items: z.array(z.object({ id: z.string(), kind: z.string() })) }),
      "/api/media?kind=anime",
    );
    expect(items.every((item) => item.kind === "anime")).toBe(true);
    expect((await request(`/api/media/${items[0].id}`)).status).toBe(200);
    expect((await request("/api/media/missing")).status).toBe(404);
    expect((await request("/api/media?kind=book")).status).toBe(400);
  });

  it("describes the Spotify playlist", async () => {
    expect((await request("/api/music")).status).toBe(500);
    const music = await request("/api/music", { SPOTIFY_PLAYLIST_ID: "list" });
    await expect(music.json()).resolves.toEqual({
      name: "Calm",
      coverUrl: "https://i.scdn.co/cover.jpg",
      spotifyUrl: "https://open.spotify.com/playlist/list",
      iframeUrl: "https://open.spotify.com/embed/playlist/list",
    });
    vi.mocked(fetch).mockResolvedValueOnce(new Response("down", { status: 503 }));
    const failed = await request("/api/music", { SPOTIFY_PLAYLIST_ID: "list" });
    expect(failed.status).toBe(502);
  });

  it("serves the OpenAPI document and rejects unknown API paths", async () => {
    expect((await request("/api/openapi.json")).headers.get("content-type")).toBe(
      "application/json",
    );
    expect((await request("/api/unknown")).status).toBe(404);
  });
});

describe("Vesper owner connection", () => {
  it("starts OAuth with PKCE and reuses the registered client", async () => {
    const location = await connect();
    expect(location.searchParams.get("code_challenge_method")).toBe("S256");
    expect(location.searchParams.get("client_id")).toBe("client");
    const state = location.searchParams.get("state");
    expect(kv.values.has(`vesper:pending:${state}`)).toBe(true);
    await request("/api/vesper/connect");
    const registrations = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).endsWith("/oauth/register"));
    expect(registrations).toHaveLength(1);
  });

  it("stores the owner profile after the callback", async () => {
    expect((await request("/api/vesper/callback")).status).toBe(400);
    const location = await connect();
    const callback = await request(
      `/api/vesper/callback?code=code&state=${location.searchParams.get("state")}`,
    );
    expect(callback.headers.get("location")).toBe("/");
    await expect((await request("/api/profile")).json()).resolves.toEqual({
      profile: { handle: "yiming", name: "Yiming", image: null },
    });
  });

  it("refuses a workspace that does not own the site", async () => {
    vesper.workspace = "stranger";
    const location = await connect();
    const callback = await request(
      `/api/vesper/callback?code=code&state=${location.searchParams.get("state")}`,
    );
    expect(callback.status).toBe(500);
    await expect((await request("/api/profile")).json()).resolves.toEqual({ profile: null });
  });
});

describe("discovery documents", () => {
  it("serves robots, the API catalog and cached feeds", async () => {
    expect(await (await request("/robots.txt")).text()).toContain("Sitemap:");
    expect((await request("/.well-known/api-catalog")).headers.get("content-type")).toContain(
      "linkset+json",
    );
    for (const path of ["/sitemap.xml", "/rss.xml", "/llms.txt"]) {
      expect(await (await request(path)).text()).toContain("p1");
    }
    expect(caches.stores.get("discovery")).toHaveProperty("size", 3);
  });

  it("redirects legacy photo pages", async () => {
    const response = await request("/photos/p1");
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://moment.example/?photo=p1");
  });
});

describe("open graph images", () => {
  it("renders section images and caches them by day", async () => {
    for (const section of ["gallery", "haul", "wishlist", "collection", "atlas", "guestbook"]) {
      const response = await request(`/api/og/${section}`);
      expect(response.headers.get("content-type"), section).toBe("image/png");
    }
    const cached = [...kv.values.keys()].filter((key) => key.startsWith("moment-og:"));
    expect(cached).toHaveLength(6);
    expect(kv.values.get(cached[0])).toEqual({
      value: await (await request("/api/og/gallery")).arrayBuffer(),
      metadata: null,
    });
    expect((await request("/api/og/unknown")).status).toBe(404);
  });

  it("never caches previews", async () => {
    const preview = await request("/api/og/atlas?preview=1");
    expect(preview.headers.get("cache-control")).toContain("no-store");
    expect([...kv.values.keys()].some((key) => key.startsWith("moment-og:"))).toBe(false);
  });

  it("renders photo images from the crop or the thumbnail", async () => {
    expect((await request("/api/og/photos/p1")).status).toBe(200);
    expect((await request("/api/og/photos/p1")).status).toBe(200);
    vesper.crop = false;
    expect((await request("/api/og/photos/p2")).status).toBe(200);
    expect((await request("/api/og/photos/missing")).status).toBe(404);
    expect([...kv.values.keys()].some((key) => key.startsWith("og-font:"))).toBe(true);
  });
});

describe("pages", () => {
  it("injects static metadata and a crawler fallback into the app shell", async () => {
    const response = await request("/atlas");
    const html = await response.text();
    expect(html).toContain("<title>Atlas — My Moment</title>");
    expect(html).toContain(
      '<meta property="og:image:type" content="image/png" data-static-head />',
    );
    expect(html).toContain("<noscript><main><h1>Atlas — My Moment</h1>");
    expect(response.headers.has("link")).toBe(false);
  });

  it("describes a shared photo and escapes its text", async () => {
    const response = await request("/?photo=p1");
    const html = await response.text();
    expect(html).toContain("<title>Edinburgh — My Moment</title>");
    expect(html).toContain('"@type":"ImageObject"');
    expect(html).toContain("<p>Castle &lt;at&gt; dusk</p>");
    expect(response.headers.get("link")).toContain("api-catalog");
  });

  it("describes collection items and pages", async () => {
    const { items } = await read(itemsSchema, "/api/haul");
    const haul = await (await request(`/haul?item=${items[0].id}`)).text();
    expect(haul).toContain(`<title>${items[0].name} — My Moment</title>`);
    const wishes = await read(itemsSchema, "/api/wish");
    const wish = await (await request(`/wish?item=${wishes.items[0].id}`)).text();
    expect(wish).toContain("Saved in the wishlist");
    for (const path of ["/haul?item=missing", "/collection", "/messages", "/"]) {
      expect((await request(path)).status, path).toBe(200);
    }
  });

  it("marks unknown pages as not found", async () => {
    const response = await request("/nowhere");
    expect(response.status).toBe(404);
    expect(await response.text()).toContain('<meta name="robots" content="noindex"');
  });

  it("serves static files straight from assets", async () => {
    expect((await request("/favicon.png")).headers.get("content-type")).toBe("image/png");
  });
});
