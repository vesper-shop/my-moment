import { z } from "zod";
import type { WorkerBindings } from "~/types";

const VESPER_ORIGIN = "https://noted-this.date";
const HEADERS = { "user-agent": "my-moment" };
const PROFILE_KEY = "vesper:owner-card";
const PROFILE_TTL = 3600;

const workspaceSchema = z.object({
  workspace: z.object({ handle: z.string() }),
  profile: z.object({ name: z.string(), image: z.string().nullable() }),
});
export const profileSchema = z.object({
  handle: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});

export class VesperError extends Error {}

export async function vesperFetch(env: WorkerBindings, path: string) {
  const response = await fetch(`${VESPER_ORIGIN}${path}`, {
    headers: { ...HEADERS, authorization: `Bearer ${env.VESPER_TOKEN}` },
  });
  if (!response.ok)
    throw new VesperError(`${path}: ${response.status} ${(await response.text()).slice(0, 200)}`);
  return response;
}

/** The owner card: the workspace behind VESPER_TOKEN, cached for an hour. */
export async function readProfile(env: WorkerBindings) {
  const cached = profileSchema.safeParse(await env.MOMENT_CACHE.get(PROFILE_KEY, "json"));
  if (cached.success) return cached.data;
  const { workspace, profile } = workspaceSchema.parse(
    await (await vesperFetch(env, "/api/workspace")).json(),
  );
  const image = profile.image === null ? null : new URL(profile.image);
  if (image !== null && image.hostname === "avatars.githubusercontent.com")
    image.searchParams.set("s", "96");
  const result = {
    handle: workspace.handle,
    name: profile.name,
    image: image === null ? null : image.href,
  };
  await env.MOMENT_CACHE.put(PROFILE_KEY, JSON.stringify(result), { expirationTtl: PROFILE_TTL });
  return result;
}
