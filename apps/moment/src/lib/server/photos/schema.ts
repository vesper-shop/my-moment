import { z } from "zod";
import type { PhotoQuery } from "./types";

function isValidDay(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

const MAX_FILTER_TAGS = 20;
const MAX_SEARCH_BYTES = 48;

const searchSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => new TextEncoder().encode(value).byteLength <= MAX_SEARCH_BYTES,
    `Search must be at most ${MAX_SEARCH_BYTES} UTF-8 bytes.`,
  );

const dateSchema = z.string().refine(isValidDay, "Date must be a valid YYYY-MM-DD value.");

export const photoListQuerySchema = z
  .object({
    cursor: z.string().optional(),
    through: z.string().nullable().default(null),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    search: searchSchema.optional(),
    fromDate: dateSchema.optional(),
    toDate: dateSchema.optional(),
    tags: z
      .string()
      .refine((value) => value.split(",").length <= MAX_FILTER_TAGS, "Too many tags.")
      .default(""),
    tagMode: z.enum(["any", "all"]).default("any"),
    order: z.enum(["asc", "desc"]).default("desc"),
  })
  .transform(({ tags, tagMode, ...query }): PhotoQuery => ({
    ...query,
    tags: {
      names: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      mode: tagMode,
    },
  }));
