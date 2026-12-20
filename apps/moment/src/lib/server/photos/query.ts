import type { PhotoItem } from "~/types";
import type { PhotoPage, PhotoQuery, TagCount } from "./types";

function normalizeTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
}

const CURSOR_SEPARATOR = "|";
const UNDATED_DESC = "";
const UNDATED_ASC = "~";

function encodeCursor(sortValue: string, id: string): string {
  return btoa(encodeURIComponent([sortValue, id].join(CURSOR_SEPARATOR)));
}

function decodeCursor(raw: string): { value: string; id: string } | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw) || raw.length % 4 !== 0) return null;
  const parts = decodeURIComponent(atob(raw)).split(CURSOR_SEPARATOR);
  if (parts.length !== 2 || !parts[1]) return null;
  return { value: parts[0], id: parts[1] };
}

export function isValidCursor(raw: string): boolean {
  return decodeCursor(raw) !== null;
}

export function queryPhotos(photos: PhotoItem[], query: PhotoQuery): PhotoPage {
  const { order, limit } = query;
  const undated = order === "asc" ? UNDATED_ASC : UNDATED_DESC;
  const sortValue = (photo: PhotoItem) => (photo.date === undefined ? undated : photo.date);
  const tagNames = normalizeTags(query.tags.names);
  const search = query.search ? query.search.toLowerCase() : null;
  const nextDay = query.toDate
    ? new Date(Date.parse(`${query.toDate}T00:00:00.000Z`) + 86_400_000).toISOString().slice(0, 10)
    : null;
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;
  if (query.cursor && !cursor) throw new Error("Invalid photo cursor.");
  const key = (photo: PhotoItem) => `${sortValue(photo)}${CURSOR_SEPARATOR}${photo.id}`;
  const direction = order === "asc" ? 1 : -1;
  const after = cursor ? `${cursor.value}${CURSOR_SEPARATOR}${cursor.id}` : null;
  const matching = photos
    .filter(
      (photo) => !query.fromDate || (photo.date !== undefined && photo.date >= query.fromDate),
    )
    .filter((photo) => !nextDay || (photo.date !== undefined && photo.date < nextDay))
    .filter((photo) =>
      tagNames.length === 0
        ? true
        : query.tags.mode === "all"
          ? tagNames.every((tag) => photo.tags.includes(tag))
          : tagNames.some((tag) => photo.tags.includes(tag)),
    )
    .filter(
      (photo) =>
        !search ||
        [
          photo.title,
          ...photo.tags,
          ...(photo.description === undefined ? [] : [photo.description]),
        ].some((text) => text.toLowerCase().includes(search)),
    )
    .filter((photo) => !after || (direction === 1 ? key(photo) > after : key(photo) < after))
    .sort((a, b) => (key(a) > key(b) ? direction : -direction));
  const through = matching.findIndex((photo) => photo.id === query.through) + 1;
  const page = matching.slice(0, Math.max(limit, through));
  const last = page.at(-1);
  return {
    photos: page,
    nextCursor:
      matching.length > page.length && last ? encodeCursor(sortValue(last), last.id) : null,
  };
}

export function countTags(photos: PhotoItem[]): TagCount[] {
  return [
    ...Map.groupBy(
      photos.flatMap((photo) => photo.tags),
      (tag) => tag,
    ),
  ]
    .map(([name, uses]) => ({ name, count: uses.length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
