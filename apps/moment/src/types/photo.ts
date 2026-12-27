import { z } from "zod";

export const geoSchema = z.object({ lat: z.number(), lng: z.number() });

export const exifSchema = z.object({
  camera: z.string().nullable(),
  lens: z.string().nullable(),
  focalLength: z.number().nullable(),
  focalLength35: z.number().nullable(),
  fNumber: z.number().nullable(),
  exposure: z.number().nullable(),
  exposureBias: z.number().nullable(),
  iso: z.number().nullable(),
  film: z.string().nullable(),
});

export type PhotoExif = z.infer<typeof exifSchema>;

export const photoItemSchema = z.object({
  id: z.string(),
  version: z.string().describe("Changes when the photo's file is replaced."),
  url: z.string().describe("A JPEG up to 2560 px on its long side."),
  thumbnailUrl: z.string().describe("A JPEG up to 960 px on its long side."),
  thumbHash: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  width: z.number(),
  height: z.number(),
  tags: z.array(z.string()),
  date: z.string().describe("When it was taken, or when its entry happened if that is unknown."),
  takenAt: z.string().nullable(),
  offset: z.number().nullable().describe("The camera's distance from UTC in minutes."),
  geo: geoSchema.nullable(),
  altitude: z.number().nullable(),
  place: z.string().nullable(),
  exif: exifSchema,
});

export type PhotoItem = z.infer<typeof photoItemSchema>;

export const tagCountSchema = z.object({
  name: z.string(),
  count: z.number().int(),
});

export type TagCount = z.infer<typeof tagCountSchema>;

export const photoFactsSchema = z.object({
  place: z.string().nullable(),
  position: z.string().nullable(),
  time: z.string(),
  zone: z.string().nullable(),
  camera: z.string().nullable(),
  lens: z.string().nullable(),
  settings: z.array(z.object({ label: z.string(), value: z.string() })),
  frame: z.string(),
});

export type PhotoFacts = z.infer<typeof photoFactsSchema>;

export type PhotoReading = PhotoFacts["settings"][number];

export interface PhotoTones {
  brightness: number;
  contrast: number;
  shadows: number;
  highlights: number;
  channels: number[][];
}

export type CaptureTime = Pick<PhotoFacts, "time" | "zone">;
