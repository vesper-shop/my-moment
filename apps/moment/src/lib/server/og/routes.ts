import { Hono } from "hono";
import type { WorkerEnv } from "~/lib/server/access";
import { MAPBOX_TOKEN } from "~/lib/map";
import { DEFAULT_GROUPS, groups } from "~/modules/atlas/places";
import { haulItems, mediaItems, wishlistItems } from "../collection/static";
import { mimeType, photoTitle } from "../discovery";
import { countPhotos, getPhoto, listRecentPhotos, photoImage } from "../photos/repository";
import { SITE_ORIGIN } from "~/lib/seo";
import { getOgImageVersion, readOgImageKv, writeOgImageKv } from "./cache";
import { renderOgImage, renderOgPhoto, renderOgPng, type OgDot } from ".";

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768));
  }
  return btoa(binary);
}

export const og = new Hono<WorkerEnv>();

og.get("/photos/:id", async (c) => {
  const photo = await getPhoto(c.env, c.req.param("id"));
  if (!photo) return c.notFound();

  const pngHeaders = {
    "Content-Type": "image/png",
    "Cache-Control": "public, max-age=86400, s-maxage=86400",
  };
  const section = `photo-${photo.id}`;
  const stamp = Date.parse(photo.updatedAt);
  const imageVersion = getOgImageVersion();
  const cached = await readOgImageKv(c.env.MOMENT_CACHE, section, stamp, imageVersion);
  if (cached) return new Response(cached, { headers: pngHeaders });

  const crop = await fetch(
    new URL(
      `/cdn-cgi/image/width=1240,height=1240,fit=scale-down,format=jpeg${photo.url}`,
      SITE_ORIGIN,
    ),
  );
  let image: string;
  if (crop.ok && crop.headers.get("Content-Type") === "image/jpeg") {
    image = `data:image/jpeg;base64,${arrayBufferToBase64(await crop.arrayBuffer())}`;
  } else {
    const thumbnail = await photoImage(c.env, photo.id, "thumb");
    image = `data:image/jpeg;base64,${arrayBufferToBase64(await thumbnail.arrayBuffer())}`;
  }

  const logo = await c.env.ASSETS.fetch(new Request(new URL("/favicon.png", c.req.url)));
  const svg = renderOgPhoto({
    title: photoTitle(photo),
    meta: [
      ...(photo.date
        ? [
            new Date(photo.date).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            }),
          ]
        : []),
      ...photo.tags.slice(0, 1),
    ].join(" · "),
    logo: `data:image/png;base64,${arrayBufferToBase64(await logo.arrayBuffer())}`,
    image,
    ratio: photo.height > 0 ? photo.width / photo.height : 4 / 3,
  });
  const png = await renderOgPng(svg, c.env.MOMENT_CACHE);
  await writeOgImageKv(c.env.MOMENT_CACHE, section, stamp, imageVersion, png);
  return new Response(png, { headers: pngHeaders });
});

og.get("/:section", async (c) => {
  const section = c.req.param("section");
  const preview = c.req.query("preview") === "1";
  const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

  let title: string;
  let subtitle: string;
  let total: number;
  let urls: string[] = [];
  if (section === "gallery") {
    total = await countPhotos(c.env);
    title = "Gallery";
    subtitle = count(total, "moment");
    urls = (await listRecentPhotos(c.env, 3)).map((photo) => photo.thumbnailUrl);
  } else if (section === "haul") {
    total = haulItems.length;
    title = "Haul";
    subtitle = count(total, "item");
    urls = haulItems.flatMap((item) => (item.imageUrl ? [item.imageUrl] : [])).slice(0, 3);
  } else if (section === "wishlist") {
    total = wishlistItems.length;
    title = "Wishlist";
    subtitle = count(total, "item");
    urls = wishlistItems.flatMap((item) => (item.imageUrl ? [item.imageUrl] : [])).slice(0, 3);
  } else if (section === "collection") {
    const anime = mediaItems.filter((item) => item.kind === "anime");
    const film = mediaItems.filter((item) => item.kind === "film");
    total = anime.length + film.length;
    title = "Collection";
    subtitle = "Playlists, anime, films, and the things I love";
    urls = [anime, film].flatMap((items) =>
      items.flatMap((item) => (item.imageUrl ? [item.imageUrl] : [])).slice(0, 2),
    );
  } else if (section === "atlas") {
    total = 0;
    title = "Atlas";
    subtitle = "Places that became part of the story";
  } else if (section === "guestbook") {
    total = 0;
    title = "Guestbook";
    subtitle = "Notes left along the way";
  } else {
    return c.notFound();
  }

  const pngHeaders = {
    "Content-Type": "image/png",
    "Cache-Control": preview
      ? "no-store, no-cache, must-revalidate"
      : "public, max-age=86400, s-maxage=86400",
  };

  const imageVersion = getOgImageVersion();
  if (!preview) {
    const cached = await readOgImageKv(c.env.MOMENT_CACHE, section, total, imageVersion);
    if (cached) {
      return new Response(cached, { headers: pngHeaders });
    }
  }

  const images = (
    await Promise.all(
      urls.map(async (url) => {
        const photoId = url.match(/^\/api\/photos\/([^/]+)\/thumb$/);
        const response = photoId
          ? await photoImage(c.env, photoId[1], "thumb")
          : await c.env.ASSETS.fetch(new Request(new URL(url, c.req.url)));
        return response.ok
          ? `data:${photoId ? "image/jpeg" : mimeType(url)};base64,${arrayBufferToBase64(await response.arrayBuffer())}`
          : null;
      }),
    )
  ).filter((image) => image !== null);

  let dots: OgDot[] = [];
  if (section === "atlas") {
    const zoom = 1.15;
    const center: [number, number] = [58.5, 44];
    const map = await fetch(
      `https://api.mapbox.com/styles/v1/mapbox/light-v10/static/${center[0]},${center[1]},${zoom},0/500x500@2x?access_token=${MAPBOX_TOKEN}&logo=false&attribution=false`,
      { headers: { Referer: `${SITE_ORIGIN}/` } },
    );
    if (map.ok) {
      images.push(`data:image/png;base64,${arrayBufferToBase64(await map.arrayBuffer())}`);
      const world = 512 * 2 ** zoom;
      const [[cx, cy], ...points] = [
        { coords: center, color: "" },
        ...groups
          .filter((group) => DEFAULT_GROUPS.includes(group.label))
          .flatMap((group) =>
            group.places.map((place) => ({ coords: place.coords, color: group.color })),
          ),
      ].map(({ coords: [lng, lat], color }): [number, number, string] => {
        const sin = Math.sin((lat * Math.PI) / 180);
        return [
          ((lng + 180) / 360) * world,
          (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world,
          color,
        ];
      });
      dots = points.map(([x, y, color]) => ({ x: x - cx + 250, y: y - cy + 250, color }));
    }
  }

  const logo = await c.env.ASSETS.fetch(new Request(new URL("/favicon.png", c.req.url)));
  const svg = renderOgImage({
    title,
    subtitle,
    logo: `data:image/png;base64,${arrayBufferToBase64(await logo.arrayBuffer())}`,
    images,
    dots,
  });
  const png = await renderOgPng(svg, c.env.MOMENT_CACHE);
  if (!preview) {
    await writeOgImageKv(c.env.MOMENT_CACHE, section, total, imageVersion, png);
  }
  return new Response(png, { headers: pngHeaders });
});
