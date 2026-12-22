import { z } from "zod";

export const musicResponseSchema = z.object({
  name: z.string(),
  coverUrl: z.string().optional(),
  spotifyUrl: z.string(),
  iframeUrl: z.string(),
});

export type MusicResponse = z.infer<typeof musicResponseSchema>;
