import { z } from "zod";
import { SITE_NAME } from "~/lib/seo";
import { photoListQuerySchema } from "~/lib/server/photos/schema";
import { profileSchema } from "~/lib/server/vesper";
import {
  goodsItemSchema,
  mediaItemSchema,
  mediaKindSchema,
  musicResponseSchema,
  photoFactsSchema,
  photoItemSchema,
  tagCountSchema,
  wishItemSchema,
} from "~/types";

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const list = (name: string) => ({ type: "array", items: ref(name) });
const object = (properties: Record<string, object>) => ({
  type: "object",
  required: Object.keys(properties),
  properties,
});
const json = (description: string, schema: object) => ({
  description,
  content: { "application/json": { schema } },
});

const id = { name: "id", in: "path", required: true, schema: { type: "string" } };
const invalid = json("Invalid query", ref("Error"));
const missing = json("Not found", ref("Error"));
const nextCursor = { type: ["string", "null"] };

export function openApi(origin: string) {
  const query = z.toJSONSchema(photoListQuerySchema, { io: "input" });
  const photoQuery = Object.entries({ ...query.properties }).map(([name, schema]) => ({
    name,
    in: "query",
    schema,
  }));

  return {
    openapi: "3.1.0",
    info: {
      title: `${SITE_NAME} API`,
      version: "1.0.0",
      description:
        "Read-only and public. Photos come from the Vesper journal @yiming1234. Image paths in responses are relative to the site origin. Requests that have to reach Vesper answer 503 while it is busy, with Retry-After when known, and 502 when it fails.",
    },
    servers: [{ url: origin }],
    security: [],
    components: {
      schemas: {
        Photo: z.toJSONSchema(photoItemSchema),
        PhotoFacts: z.toJSONSchema(photoFactsSchema),
        TagCount: z.toJSONSchema(tagCountSchema),
        HaulItem: z.toJSONSchema(goodsItemSchema),
        WishItem: z.toJSONSchema(wishItemSchema),
        MediaItem: z.toJSONSchema(mediaItemSchema),
        Music: z.toJSONSchema(musicResponseSchema),
        Profile: z.toJSONSchema(profileSchema),
        Error: object({ error: { type: "string" } }),
      },
    },
    paths: {
      "/api/photos": {
        get: {
          operationId: "listPhotos",
          summary: "List or search photos",
          description: "Pass nextCursor as cursor for the next page.",
          parameters: photoQuery,
          responses: {
            "200": json("A page of photos", object({ photos: list("Photo"), nextCursor })),
            "400": invalid,
          },
        },
      },
      "/api/photos/{id}": {
        get: {
          operationId: "getPhoto",
          summary: "Get a photo",
          parameters: [id],
          responses: {
            "200": json("The photo", object({ photo: ref("Photo"), facts: ref("PhotoFacts") })),
            "404": missing,
          },
        },
      },
      "/api/photos/{id}/map/{theme}": {
        get: {
          operationId: "getPhotoMap",
          summary: "Get a map of the place where a photo was taken",
          parameters: [
            id,
            {
              name: "theme",
              in: "path",
              required: true,
              schema: { type: "string", enum: ["light", "dark"] },
            },
          ],
          responses: {
            "200": { description: "The map", content: { "image/png": {} } },
            "404": { description: "The photo has no position" },
          },
        },
      },
      "/api/photos/{id}/{size}": {
        get: {
          operationId: "getPhotoImage",
          summary: "Get a photo's image file",
          parameters: [
            id,
            {
              name: "size",
              in: "path",
              required: true,
              schema: { type: "string", enum: ["large", "thumb"] },
            },
          ],
          responses: {
            "200": { description: "The image", content: { "image/*": {} } },
            "404": { description: "Not found" },
          },
        },
      },
      "/api/gallery": {
        get: {
          operationId: "getGallery",
          summary: "Get a page of photos with every tag count and the photo total",
          parameters: photoQuery,
          responses: {
            "200": json(
              "A page of photos with totals",
              object({
                photos: list("Photo"),
                nextCursor,
                tags: list("TagCount"),
                total: { type: "integer" },
              }),
            ),
            "400": invalid,
          },
        },
      },
      "/api/atlas": {
        get: {
          operationId: "listAllPhotos",
          summary: "List every photo without paging",
          responses: { "200": json("Every photo", object({ photos: list("Photo") })) },
        },
      },
      "/api/tags": {
        get: {
          operationId: "listTags",
          summary: "List tags with photo counts, most used first",
          responses: { "200": json("Tag counts", object({ tags: list("TagCount") })) },
        },
      },
      "/api/profile": {
        get: {
          operationId: "getProfile",
          summary: "Get the owner's public profile",
          responses: { "200": json("The profile", object({ profile: ref("Profile") })) },
        },
      },
      "/api/haul": {
        get: {
          operationId: "listHaul",
          summary: "List purchases with price, rating and comment",
          responses: { "200": json("Every purchase", object({ items: list("HaulItem") })) },
        },
      },
      "/api/haul/{id}": {
        get: {
          operationId: "getHaulItem",
          summary: "Get a purchase",
          parameters: [id],
          responses: { "200": json("The purchase", ref("HaulItem")), "404": missing },
        },
      },
      "/api/wish": {
        get: {
          operationId: "listWishes",
          summary: "List wanted items",
          responses: { "200": json("Every wanted item", object({ items: list("WishItem") })) },
        },
      },
      "/api/wish/{id}": {
        get: {
          operationId: "getWish",
          summary: "Get a wanted item",
          parameters: [id],
          responses: { "200": json("The wanted item", ref("WishItem")), "404": missing },
        },
      },
      "/api/media": {
        get: {
          operationId: "listMedia",
          summary: "List watched anime or films",
          parameters: [
            {
              name: "kind",
              in: "query",
              required: true,
              schema: z.toJSONSchema(mediaKindSchema),
            },
          ],
          responses: {
            "200": json("Every item of the kind", object({ items: list("MediaItem") })),
            "400": invalid,
          },
        },
      },
      "/api/media/{id}": {
        get: {
          operationId: "getMediaItem",
          summary: "Get an anime or film",
          parameters: [id],
          responses: { "200": json("The anime or film", ref("MediaItem")), "404": missing },
        },
      },
      "/api/music": {
        get: {
          operationId: "getMusic",
          summary: "Get the public Spotify playlist",
          responses: {
            "200": json("The playlist", ref("Music")),
            "500": json("No playlist is configured", ref("Error")),
            "502": json("Spotify is unavailable", ref("Error")),
          },
        },
      },
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Check that the Worker is running",
          responses: {
            "200": json(
              "Running",
              object({
                ok: { type: "boolean" },
                service: { type: "string" },
                runtime: { type: "string" },
              }),
            ),
          },
        },
      },
    },
  };
}
