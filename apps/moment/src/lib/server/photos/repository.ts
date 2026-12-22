import { waitUntil } from "cloudflare:workers";
import { z } from "zod";
import type { PhotoItem, WorkerBindings } from "~/types";
import { vesperFetch } from "../vesper";
import { countTags, queryPhotos } from "./query";
import type { PhotoPage, PhotoQuery, TagCount } from "./types";

const CACHE_KEY = "vesper:photos";
const FRESH_MS = 60_000;
// KV keeps serving the previous read for up to a minute after a refresh.
let refreshedAt = 0;
const OPENING_QUERY: PhotoQuery = {
  through: null,
  limit: 1,
  order: "desc",
  tags: { names: [], mode: "any" },
};

const geoSchema = z.object({ lat: z.number(), lng: z.number() }).nullable();
const photoPageSchema = z.object({
  photos: z.array(
    z.object({
      id: z.string(),
      width: z.number(),
      height: z.number(),
      takenAt: z.number().nullable(),
      geo: geoSchema,
      entryId: z.string(),
      caption: z.string(),
      tags: z.array(z.string()),
      occurredAt: z.number(),
      visibility: z.enum(["private", "public"]),
      thumbHash: z.string(),
    }),
  ),
  next: z.string().nullable(),
});

const hex = (base64url: string) =>
  Array.from(atob(base64url.replaceAll("-", "+").replaceAll("_", "/")), (char) =>
    char.charCodeAt(0).toString(16).padStart(2, "0"),
  ).join("");

async function fetchPhotos(env: WorkerBindings): Promise<PhotoItem[]> {
  const photos: z.output<typeof photoPageSchema>["photos"] = [];
  let before: string | null = null;
  do {
    const query = before ? `?before=${encodeURIComponent(before)}` : "";
    const page = photoPageSchema.parse(
      await (await vesperFetch(env, `/api/photos${query}`)).json(),
    );
    photos.push(...page.photos);
    before = page.next;
  } while (before);
  return photos
    .filter((photo) => photo.visibility === "public")
    .map((photo) => {
      const [title = "", ...rest] = photo.caption.split("\n\n");
      const date = new Date(
        photo.takenAt === null ? photo.occurredAt : photo.takenAt,
      ).toISOString();
      return {
        id: photo.id,
        url: `/api/photos/${photo.id}/original`,
        thumbnailUrl: `/api/photos/${photo.id}/thumb`,
        thumbHash: hex(photo.thumbHash),
        title,
        description: rest.length === 0 ? undefined : rest.join("\n\n"),
        width: photo.width,
        height: photo.height,
        aspectRatio: photo.width / photo.height,
        tags: photo.tags,
        date,
        updatedAt: date,
        geo: photo.geo === null ? undefined : photo.geo,
      };
    });
}

async function refreshPhotos(env: WorkerBindings) {
  const photos = await fetchPhotos(env);
  await env.MOMENT_CACHE.put(CACHE_KEY, JSON.stringify(photos), { metadata: { at: Date.now() } });
  return photos;
}

async function cachedPhotos(env: WorkerBindings) {
  const { value, metadata } = await env.MOMENT_CACHE.getWithMetadata<PhotoItem[], { at: number }>(
    CACHE_KEY,
    "json",
  );
  if (value === null) return { photos: await refreshPhotos(env), stale: false };
  return { photos: value, stale: metadata === null || Date.now() - metadata.at > FRESH_MS };
}

export async function loadPhotos(env: WorkerBindings): Promise<PhotoItem[]> {
  const { photos, stale } = await cachedPhotos(env);
  if (stale && Date.now() - refreshedAt > FRESH_MS) {
    refreshedAt = Date.now();
    waitUntil(refreshPhotos(env));
  }
  return photos;
}

export async function isPublic(env: WorkerBindings, id: string) {
  return (await cachedPhotos(env)).photos.some((photo) => photo.id === id);
}

export async function listPhotos(env: WorkerBindings, query: PhotoQuery): Promise<PhotoPage> {
  return queryPhotos(await loadPhotos(env), query);
}

export async function listRecentPhotos(env: WorkerBindings, limit: number): Promise<PhotoItem[]> {
  return (await loadPhotos(env)).slice(0, limit);
}

export async function countPhotos(env: WorkerBindings): Promise<number> {
  return (await loadPhotos(env)).length;
}

export async function cachedOpeningImage(env: WorkerBindings): Promise<string | null> {
  const cached = await env.MOMENT_CACHE.get<PhotoItem[]>(CACHE_KEY, "json");
  if (cached === null) return null;
  const { photos } = queryPhotos(cached, OPENING_QUERY);
  return photos.length === 0 ? null : photos[0].thumbnailUrl;
}

export async function getPhoto(env: WorkerBindings, id: string): Promise<PhotoItem | null> {
  const photo = (await loadPhotos(env)).find((candidate) => candidate.id === id);
  return photo === undefined ? null : photo;
}

export async function listTagCounts(env: WorkerBindings): Promise<TagCount[]> {
  return countTags(await loadPhotos(env));
}

export const photoImage = (env: WorkerBindings, id: string, size: "original" | "thumb") =>
  vesperFetch(env, `/api/photos/${id}?size=${size}`);
