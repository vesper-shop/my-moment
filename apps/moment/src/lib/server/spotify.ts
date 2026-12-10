import { z } from "zod";
import type { MusicResponse } from "~/types";

export async function getSpotifyMusic(playlistId: string): Promise<MusicResponse> {
  const spotifyUrl = `https://open.spotify.com/playlist/${playlistId}`;
  const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`;

  const response = await fetch(oembedUrl);
  if (!response.ok) {
    throw new Error(`Spotify oEmbed request failed (${response.status})`);
  }

  const data = z
    .object({
      title: z.string().default("Playlist"),
      thumbnail_url: z.string().optional(),
      iframe_url: z.string().default(`https://open.spotify.com/embed/playlist/${playlistId}`),
    })
    .parse(await response.json());
  return {
    name: data.title,
    coverUrl: data.thumbnail_url,
    spotifyUrl,
    iframeUrl: data.iframe_url,
  };
}
