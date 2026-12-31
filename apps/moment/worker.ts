import { Hono } from "hono";
import { cors } from "hono/cors";
import { photoFacts } from "~/lib/camera";
import { staticMap } from "~/lib/map";
import type { WorkerEnv } from "~/lib/server/access";
import { haulItems, mediaItems, wishlistItems } from "~/lib/server/collection/static";
import {
  API_LINK_HEADER,
  DISCOVERY_LIMIT,
  apiCatalog,
  edgeCache,
  llmsTxt,
  photoUrl,
  publicResponse,
  robotsTxt,
  rssXml,
  sitemapXml,
} from "~/lib/server/discovery";
import { openApi } from "~/lib/server/discovery/openapi";
import { og } from "~/lib/server/og/routes";
import { resolvePageMeta, staticHead } from "~/lib/server/pages";
import { isValidCursor } from "~/lib/server/photos/query";
import {
  countPhotos,
  getPhoto,
  listPhotos,
  listRecentPhotos,
  listTagCounts,
  loadPhotos,
  photoImage,
} from "~/lib/server/photos/repository";
import { photoListQuerySchema } from "~/lib/server/photos/schema";
import { getSpotifyMusic } from "~/lib/server/spotify";
import { readProfile } from "~/lib/server/vesper";
import { SITE_ORIGIN } from "~/lib/seo";
import { mediaKindSchema } from "~/types/media";

const PHOTO_CACHE = "public, max-age=300";

const app = new Hono<WorkerEnv>();

app.use("/api/*", cors({ origin: "*", allowMethods: ["GET", "HEAD"] }));

app.get("/api/health", (c) =>
  c.json({
    ok: true,
    service: "my-moment",
    runtime: "cloudflare-worker",
  }),
);

// First gallery page with the filter panel's tag counts, like memos' page load.
app.get("/api/gallery", async (c) => {
  const query = photoListQuerySchema.safeParse(c.req.query());
  if (!query.success) return c.json({ error: query.error.issues[0]?.message }, 400);
  if (query.data.cursor && !isValidCursor(query.data.cursor)) {
    return c.json({ error: "Invalid cursor." }, 400);
  }

  const [page, tags, total] = await Promise.all([
    listPhotos(c.env, query.data),
    listTagCounts(c.env),
    countPhotos(c.env),
  ]);
  return c.json({ ...page, tags, total });
});

app.get("/api/atlas", async (c) => {
  return c.json({ photos: await loadPhotos(c.env) });
});

// Later gallery pages, like memos' GET /api/memos.
app.get("/api/photos", async (c) => {
  const query = photoListQuerySchema.safeParse(c.req.query());
  if (!query.success) return c.json({ error: query.error.issues[0]?.message }, 400);
  if (query.data.cursor && !isValidCursor(query.data.cursor)) {
    return c.json({ error: "Invalid cursor." }, 400);
  }
  return c.json(await listPhotos(c.env, query.data));
});

// Photo ids never contain a dot, so stored files such as image1.png reach the R2 route below.
app.get("/api/photos/:id{[^./]+}", async (c) => {
  const id = c.req.param("id");
  const photo = await getPhoto(c.env, id);
  if (!photo) return c.json({ error: "Photo not found" }, 404);
  return c.json({ photo, facts: photoFacts(photo) }, 200, { "cache-control": PHOTO_CACHE });
});

app.get("/api/photos/:id/map/:theme{light|dark}", async (c) => {
  const photo = await getPhoto(c.env, c.req.param("id"));
  if (!photo || photo.geo === null) return c.notFound();
  const { lat, lng } = photo.geo;
  return edgeCache(c.req.raw, c.executionCtx, () =>
    fetch(staticMap(c.req.param("theme"), lat, lng), { headers: { referer: `${SITE_ORIGIN}/` } }),
  );
});

app.get("/api/photos/:id/:size{original|large|thumb}", async (c) => {
  const size = c.req.param("size") === "thumb" ? "thumb" : "large";
  const photo = await getPhoto(c.env, c.req.param("id"));
  if (!photo) return c.notFound();
  if (c.req.param("size") === "original" || c.req.query("v") !== photo.version) {
    c.header("cache-control", PHOTO_CACHE);
    return c.redirect(size === "thumb" ? photo.thumbnailUrl : photo.url);
  }
  return edgeCache(
    c.req.raw,
    c.executionCtx,
    async () =>
      new Response(await photoImage(c.env, photo, size), {
        headers: {
          "content-type": "image/jpeg",
          "cache-control": "public, max-age=31536000, immutable",
        },
      }),
  );
});

app.get("/api/profile", async (c) => c.json({ profile: await readProfile(c.env) }));

app.get("/api/tags", async (c) => {
  return c.json({ tags: await listTagCounts(c.env) });
});

app.get("/api/haul", (c) => c.json({ items: haulItems }));

app.get("/api/haul/:id", (c) => {
  const item = haulItems.find((entry) => entry.id === c.req.param("id"));
  return item ? c.json(item) : c.json({ error: "Not found" }, 404);
});

app.get("/api/wish", (c) => c.json({ items: wishlistItems }));

app.get("/api/wish/:id", (c) => {
  const item = wishlistItems.find((entry) => entry.id === c.req.param("id"));
  return item ? c.json(item) : c.json({ error: "Not found" }, 404);
});

app.get("/api/media", (c) => {
  const kind = mediaKindSchema.safeParse(c.req.query("kind"));
  if (!kind.success) return c.json({ error: "kind must be anime or film" }, 400);
  return c.json({ items: mediaItems.filter((item) => item.kind === kind.data) });
});

app.get("/api/media/:id", (c) => {
  const item = mediaItems.find((entry) => entry.id === c.req.param("id"));
  return item ? c.json(item) : c.json({ error: "Not found" }, 404);
});

app.get("/api/music", async (c) => {
  const playlistId = c.env.SPOTIFY_PLAYLIST_ID;
  if (!playlistId) return c.json({ error: "Spotify playlist is not configured" }, 500);
  try {
    return c.json(await getSpotifyMusic(playlistId));
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "Spotify unavailable" }, 502);
  }
});

app.get("/api/openapi.json", (c) => c.json(openApi(SITE_ORIGIN)));

app.route("/api/og", og);

app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

app.get("/robots.txt", () => publicResponse(robotsTxt(SITE_ORIGIN), "text/plain; charset=utf-8"));

app.get("/.well-known/api-catalog", (c) =>
  c.json(apiCatalog(SITE_ORIGIN), 200, {
    "Content-Type": 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
    Link: '</.well-known/api-catalog>; rel="api-catalog"',
  }),
);

app.get("/sitemap.xml", (c) =>
  edgeCache(c.req.raw, c.executionCtx, async () =>
    publicResponse(
      sitemapXml(await listRecentPhotos(c.env, DISCOVERY_LIMIT), SITE_ORIGIN),
      "application/xml; charset=utf-8",
    ),
  ),
);

app.get("/rss.xml", (c) =>
  edgeCache(c.req.raw, c.executionCtx, async () =>
    publicResponse(
      rssXml(await listRecentPhotos(c.env, DISCOVERY_LIMIT), SITE_ORIGIN),
      "application/rss+xml; charset=utf-8",
    ),
  ),
);

app.get("/llms.txt", (c) =>
  edgeCache(c.req.raw, c.executionCtx, async () =>
    publicResponse(
      llmsTxt(await listRecentPhotos(c.env, DISCOVERY_LIMIT), SITE_ORIGIN),
      "text/plain; charset=utf-8",
    ),
  ),
);

app.get("/photos/:id{[^/]+}", (c) =>
  c.redirect(photoUrl(new URL(c.req.url).origin, c.req.param("id")), 301),
);

app.get("*", async (c) => {
  if (!c.env.ASSETS) return c.notFound();

  const url = new URL(c.req.url);
  if (url.pathname.startsWith("/assets/")) {
    const asset = await c.env.ASSETS.fetch(c.req.raw);
    if (!asset.ok) return asset;
    const response = new Response(asset.body, asset);
    response.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    return response;
  }
  if (url.pathname.startsWith("/@") || /\.[a-zA-Z0-9]+$/.test(url.pathname)) {
    return c.env.ASSETS.fetch(c.req.raw);
  }

  const accept = c.req.raw.headers.get("accept");
  if (
    url.pathname === "/" &&
    url.search === "" &&
    accept !== null &&
    accept.includes("text/markdown")
  ) {
    const llms = await app.request(new URL("/llms.txt", url), {}, c.env, c.executionCtx);
    const markdown = new Response(llms.body, llms);
    markdown.headers.set("Content-Type", "text/markdown; charset=utf-8");
    markdown.headers.set("Vary", "Accept");
    markdown.headers.set("Link", API_LINK_HEADER);
    return markdown;
  }

  const indexUrl = new URL("/", url);
  const htmlRes = await c.env.ASSETS.fetch(
    new Request(indexUrl.toString(), {
      headers: c.req.raw.headers,
      method: "GET",
    }),
  );

  const page = await resolvePageMeta(url, c.env);
  const { head, body } = staticHead(page);
  const response = new HTMLRewriter()
    .on("title", {
      element(element) {
        element.setInnerContent(page.title);
        element.setAttribute("data-static-head", "");
      },
    })
    .on("head", {
      element(el) {
        el.append(head, { html: true });
      },
    })
    .on("body", {
      element(el) {
        if (body) el.prepend(body, { html: true });
      },
    })
    .transform(htmlRes);
  const headers = new Headers(response.headers);
  if (url.pathname === "/") {
    headers.append("Link", API_LINK_HEADER);
    headers.append("Vary", "Accept");
  }
  return new Response(response.body, { status: page.notFound ? 404 : response.status, headers });
});

export default app;
