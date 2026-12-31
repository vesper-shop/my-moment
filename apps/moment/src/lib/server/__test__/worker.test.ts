import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { z } from "zod";
import { PHOTO } from "~/lib/__test__/photo";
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
  version: "4f1d",
  width: 1200,
  height: 800,
  takenAt: day("2026-05-01T08:00:00Z"),
  offset: 60,
  geo: { lat: 55.95, lng: -3.19 },
  altitude: 80,
  place: "Edinburgh",
  exif: { ...PHOTO.exif, camera: "Apple iPhone 17" },
  entryId: `entry-${id}`,
  caption: "Edinburgh\n\nCastle <at> dusk",
  tags: ["travel", "scotland"],
  occurredAt: day("2026-05-02T08:00:00Z"),
  visibility: "public",
  thumbHash: "AQID",
  ...overrides,
});

let ownerImage: string | null = null;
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
  crop: true,
  image: () => bytes("image/jpeg"),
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
    if (url.pathname.startsWith("/api/photos/")) return vesper.image();
    if (url.pathname === "/api/workspace")
      return auth === "Bearer vesper-token"
        ? json({
            workspace: { handle: "yiming" },
            profile: { name: "Yiming", image: ownerImage },
          })
        : json({ error: "unauthorized" }, 401);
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

beforeEach(() => {
  kv = memoryKv();
  caches = memoryCaches();
  vesper.crop = true;
  vesper.image = () => bytes("image/jpeg");
  ownerImage = null;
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
      url: "/api/photos/p1/large?v=4f1d",
      takenAt: "2026-05-01T08:00:00.000Z",
      offset: 60,
      place: "Edinburgh",
      exif: { camera: "Apple iPhone 17", lens: null },
    });
    expect(body.photos[0]).toMatchObject({
      geo: null,
      takenAt: null,
      date: "2026-05-02T08:00:00.000Z",
    });
  });

  it("serves cached photos and refreshes them in the background when stale", async () => {
    await request("/api/atlas");
    const fetches = vi.mocked(fetch).mock.calls.length;
    await request("/api/atlas");
    expect(vi.mocked(fetch).mock.calls.length).toBe(fetches);
    expect(runtime.waitUntil).not.toHaveBeenCalled();
    await kv.put("photos", JSON.stringify([]), { metadata: { at: 0 } });
    await expect((await request("/api/atlas")).json()).resolves.toEqual({ photos: [] });
    await request("/api/atlas");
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
    const linked = await read(pageSchema, "/api/gallery?limit=1&through=p1");
    expect(linked.photos.map((photo) => photo.id)).toEqual(["p2", "p1"]);
    expect(linked.nextCursor).toBeNull();
    const page = await read(pageSchema, "/api/photos?limit=1");
    expect(page.photos).toHaveLength(1);
    expect(page.nextCursor).toEqual(expect.any(String));
    await expect((await request("/api/photos/p1")).json()).resolves.toMatchObject({
      photo: { id: "p1" },
      facts: {
        place: "Edinburgh",
        position: "55.95000° N, 3.19000° W · 80 m",
        time: "May 1, 2026 at 9:00:00 AM",
        zone: "Friday · UTC+1",
        camera: "Apple iPhone 17",
        lens: null,
        settings: [],
        frame: "1.0 MP · 3:2",
      },
    });
    expect((await request("/api/photos/secret")).status).toBe(404);
  });

  it("map of a public photo's place", async () => {
    const map = await request("/api/photos/p1/map/dark");
    expect(map.headers.get("content-type")).toBe("image/png");
    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url))).toContainEqual(
      expect.stringMatching(/dark-v11\/static\/-3\.19,55\.95,13/),
    );
    for (const path of ["/api/photos/p2/map/dark", "/api/photos/secret/map/dark"])
      expect((await request(path)).status).toBe(404);
  });

  it("answers browsers on other sites", async () => {
    for (const path of ["/api/photos", "/api/photos/p1/thumb?v=4f1d"]) {
      expect((await request(path)).headers.get("access-control-allow-origin")).toBe("*");
    }
    expect((await request("/")).headers.get("access-control-allow-origin")).toBeNull();
  });

  it("proxies images only for public photos through the edge cache", async () => {
    const image = await request("/api/photos/p1/thumb?v=4f1d");
    expect(image.headers.get("cache-control")).toContain("immutable");
    expect(runtime.waitUntil).toHaveBeenCalled();
    expect((await request("/api/photos/secret/large?v=4f1d")).status).toBe(404);
    expect((await request("/api/photos/secret/original")).status).toBe(404);
  });

  it("one read from Vesper per image for every data center", async () => {
    const reads = () =>
      vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith("/p1?size=thumb")).length;
    await request("/api/photos/p1/thumb?v=4f1d");
    vi.stubGlobal("caches", memoryCaches());
    const image = await request("/api/photos/p1/thumb?v=4f1d");
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(new Uint8Array([255, 216, 255]));
    expect(image.headers.get("content-type")).toBe("image/jpeg");
    expect(reads()).toBe(1);
  });

  it.each([
    [429, 503, "60"],
    [503, 503, null],
    [500, 502, null],
    [401, 502, null],
  ])("Vesper status %i as %i", async (status, expected, retryAfter) => {
    const headers = new Headers(retryAfter === null ? {} : { "retry-after": retryAfter });
    vesper.image = () => new Response("refused", { status, headers });
    const failed = await request("/api/photos/p1/large?v=4f1d");
    expect(failed.status).toBe(expected);
    expect(failed.headers.get("retry-after")).toBe(retryAfter);
    vesper.image = () => bytes("image/jpeg");
    expect((await request("/api/photos/p1/large?v=4f1d")).status).toBe(200);
  });

  it("current copy for embeds and replaced versions", async () => {
    for (const [path, target] of [
      ["/api/photos/p1/original", "/api/photos/p1/large?v=4f1d"],
      ["/api/photos/p1/large?v=old", "/api/photos/p1/large?v=4f1d"],
      ["/api/photos/p1/thumb", "/api/photos/p1/thumb?v=4f1d"],
    ]) {
      const response = await request(path);
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(target);
      expect(response.headers.get("cache-control")).toBe("public, max-age=300");
    }
    const large = await request("/api/photos/p1/large?v=4f1d");
    expect(large.status).toBe(200);
    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url))).toContain(
      "https://noted-this.date/api/photos/p1?size=large",
    );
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

describe("owner profile", () => {
  it("reads the workspace behind VESPER_TOKEN and caches it", async () => {
    for (let i = 0; i < 2; i++)
      await expect((await request("/api/profile")).json()).resolves.toEqual({
        profile: { handle: "yiming", name: "Yiming", image: null },
      });
    const lookups = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).endsWith("/api/workspace"));
    expect(lookups).toHaveLength(1);
  });

  it("requests small GitHub avatars only", async () => {
    for (const [image, expected] of [
      [
        "https://avatars.githubusercontent.com/u/1?v=4",
        "https://avatars.githubusercontent.com/u/1?v=4&s=96",
      ],
      ["https://images.example/me.png", "https://images.example/me.png"],
    ]) {
      ownerImage = image;
      kv.values.clear();
      await expect((await request("/api/profile")).json()).resolves.toMatchObject({
        profile: { image: expected },
      });
    }
  });

  it("fails when Vesper refuses the token", async () => {
    expect((await request("/api/profile", { VESPER_TOKEN: "revoked" })).status).toBe(502);
    expect(kv.values.has("vesper:owner-card")).toBe(false);
  });
});

describe("discovery documents", () => {
  it("serves robots, the API catalog and cached feeds", async () => {
    const robots = await (await request("/robots.txt")).text();
    expect(robots).toContain("Sitemap:");
    expect(robots).not.toContain("Disallow:");
    expect((await request("/.well-known/api-catalog")).headers.get("content-type")).toContain(
      "linkset+json",
    );
    for (const path of ["/sitemap.xml", "/rss.xml", "/llms.txt"]) {
      expect(await (await request(path)).text()).toContain("p1");
    }
    expect(caches.stores.get("discovery")).toHaveProperty("size", 3);
  });

  it("OpenAPI routes", async () => {
    const { paths } = z
      .object({ paths: z.record(z.string(), z.object({ get: z.object({}) })) })
      .parse(await (await request("/api/openapi.json")).json());
    const routes = app.routes
      .map(({ path }) => path.replace(/:(\w+)(?:\{[^}]+\})?/g, "{$1}"))
      .filter((path) => path.startsWith("/api/") && !/^\/api\/(og|openapi\.json|\*)/.test(path));
    expect(Object.keys(paths).toSorted()).toEqual([...new Set(routes)].toSorted());
  });

  it("home Markdown negotiation", async () => {
    const headers = { accept: "text/markdown, text/html" };
    const home = await app.request("https://moment.example/", { headers }, env(), executionCtx);
    expect(home.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(home.headers.get("vary")).toBe("Accept");
    expect(await home.text()).toContain("p1");
    expect((await request("/")).headers.get("vary")).toBe("Accept");
    const photo = await app.request(
      "https://moment.example/?photo=p1",
      { headers },
      env(),
      executionCtx,
    );
    expect(await photo.text()).toContain("<title>Edinburgh — My Moment</title>");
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

  it("preloads the opening photo from the cache", async () => {
    const calls = vi.mocked(fetch).mock.calls.length;
    expect(await (await request("/")).text()).not.toContain('rel="preload"');
    expect(vi.mocked(fetch).mock.calls.length).toBe(calls);
    await request("/api/gallery");
    expect(await (await request("/")).text()).toContain(
      '<link rel="preload" as="image" href="/api/photos/p2/thumb?v=4f1d" fetchpriority="high" />',
    );
    expect(await (await request("/atlas")).text()).not.toContain('rel="preload"');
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
