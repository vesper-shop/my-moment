import { PUBLIC_PAGE_META, SITE_NAME, type PublicPageKey } from "~/lib/seo";
import type { JsonObject } from "~/types/json";
import type { WorkerBindings } from "~/types";
import { haulItems, wishlistItems } from "./collection/static";
import {
  photoJsonLd,
  photoSummary,
  photoTitle,
  photoUrl,
  toJsonLd,
  websiteJsonLd,
} from "./discovery";
import { getOgImageVersion } from "./og/cache";
import { cachedOpeningImage, getPhoto } from "./photos/repository";

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  type: "website" | "article";
  imageType?: string;
  robots?: string;
  notFound?: boolean;
  jsonLd?: JsonObject;
  preloadImage: string | null;
  /** Plain-text body for crawlers that do not run JavaScript. */
  fallback?: { heading: string; text: string; imageUrl?: string };
}

function absoluteUrl(origin: string, path: string): string {
  return new URL(path, origin).href;
}

function ogImageUrl(origin: string, path: string): string {
  return absoluteUrl(origin, `${path}?v=${getOgImageVersion()}`);
}

function staticPageMeta(origin: string, key: PublicPageKey): PageMeta {
  const page = PUBLIC_PAGE_META[key];
  return {
    title: page.title,
    description: page.description,
    canonical: absoluteUrl(origin, page.path),
    image: ogImageUrl(origin, page.image),
    imageWidth: 1200,
    imageHeight: 630,
    imageType: "image/png",
    type: "website",
    preloadImage: null,
    fallback: { heading: page.title, text: page.description },
  };
}

function collectionItem(view: "haul" | "wishlist", id: string) {
  if (view === "wishlist") {
    const item = wishlistItems.find((entry) => entry.id === id);
    return item
      ? { item, description: [item.brand, "Saved in the wishlist"].filter(Boolean).join(" · ") }
      : null;
  }
  const item = haulItems.find((entry) => entry.id === id);
  return item
    ? {
        item,
        description: item.comment || [item.brand, "Saved in the haul"].filter(Boolean).join(" · "),
      }
    : null;
}

export async function resolvePageMeta(url: URL, env: WorkerBindings): Promise<PageMeta> {
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (path === "/") {
    const photoId = url.searchParams.get("photo");
    const photo = photoId ? await getPhoto(env, photoId) : null;
    if (photo) {
      const title = photoTitle(photo);
      const image = absoluteUrl(url.origin, photo.url);
      return {
        title: `${title} — ${SITE_NAME}`,
        description: photoSummary(photo),
        canonical: photoUrl(url.origin, photo.id),
        image: absoluteUrl(
          url.origin,
          `/api/og/photos/${photo.id}?v=${Date.parse(photo.updatedAt)}`,
        ),
        imageType: "image/png",
        imageWidth: 1200,
        imageHeight: 630,
        type: "article",
        preloadImage: null,
        jsonLd: photoJsonLd(photo, url.origin),
        fallback: {
          heading: title,
          text: photo.description ? photo.description.trim() : "",
          imageUrl: image,
        },
      };
    }
    return {
      ...staticPageMeta(url.origin, "gallery"),
      preloadImage: await cachedOpeningImage(env),
      jsonLd: websiteJsonLd(url.origin),
    };
  }
  if (path === "/atlas") return staticPageMeta(url.origin, "atlas");
  if (path === "/messages" || path === "/snapshot") return staticPageMeta(url.origin, "guestbook");
  if (path === "/collection") return staticPageMeta(url.origin, "collection");
  if (path === "/haul" || path === "/wish") {
    const view = path === "/wish" ? "wishlist" : "haul";
    const itemId = url.searchParams.get("item");
    const resolved = itemId ? collectionItem(view, itemId) : null;
    if (!resolved) return staticPageMeta(url.origin, view);
    const { item, description } = resolved;
    return {
      title: `${item.name} — ${SITE_NAME}`,
      description: description.slice(0, 160),
      canonical: absoluteUrl(url.origin, `${path}?item=${encodeURIComponent(item.id)}`),
      image: item.imageUrl
        ? absoluteUrl(
            url.origin,
            `/cdn-cgi/image/width=1200,height=630,fit=pad,background=%23faf8f3,format=jpeg${item.imageUrl}`,
          )
        : ogImageUrl(url.origin, PUBLIC_PAGE_META[view].image),
      imageType: item.imageUrl ? "image/jpeg" : "image/png",
      imageWidth: 1200,
      imageHeight: 630,
      type: "article",
      preloadImage: null,
      fallback: {
        heading: item.name,
        text: description,
        ...(item.imageUrl ? { imageUrl: absoluteUrl(url.origin, item.imageUrl) } : {}),
      },
    };
  }
  return {
    ...staticPageMeta(url.origin, "gallery"),
    title: `Not found — ${SITE_NAME}`,
    canonical: absoluteUrl(url.origin, path),
    robots: "noindex",
    notFound: true,
  };
}

function escAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function headTag(name: string, value: string) {
  if (name === "canonical")
    return `<link rel="canonical" href="${escAttr(value)}" data-static-head />`;
  const attribute = name.startsWith("og:") ? "property" : "name";
  return `<meta ${attribute}="${name}" content="${escAttr(value)}" data-static-head />`;
}

export function staticHead(page: PageMeta): { head: string; body: string } {
  const tags: Record<string, string> = {
    description: page.description,
    canonical: page.canonical,
    "og:site_name": SITE_NAME,
    "og:locale": "en_US",
    "og:title": page.title,
    "og:description": page.description,
    "og:url": page.canonical,
    "og:type": page.type,
    "twitter:card": "summary_large_image",
    "twitter:title": page.title,
    "twitter:description": page.description,
  };
  if (page.image) {
    tags["og:image"] = page.image;
    tags["og:image:secure_url"] = page.image;
    if (page.imageType) tags["og:image:type"] = page.imageType;
    tags["og:image:alt"] = page.title;
    tags["twitter:image"] = page.image;
    tags["twitter:image:alt"] = page.title;
  }
  if (page.imageWidth) tags["og:image:width"] = String(page.imageWidth);
  if (page.imageHeight) tags["og:image:height"] = String(page.imageHeight);
  if (page.robots) tags.robots = page.robots;
  const head = [
    ...Object.entries(tags).map(([name, value]) => headTag(name, value)),
    `<link rel="alternate" type="application/rss+xml" title="${SITE_NAME} RSS" href="/rss.xml" data-static-head />`,
    ...(page.preloadImage === null
      ? []
      : [
          `<link rel="preload" as="image" href="${escAttr(page.preloadImage)}" fetchpriority="high" />`,
        ]),
    ...(page.jsonLd
      ? [`<script type="application/ld+json" data-static-head>${toJsonLd(page.jsonLd)}</script>`]
      : []),
  ].join("\n    ");
  const fallback = page.fallback;
  const body = fallback
    ? [
        "<noscript><main>",
        `<h1>${escAttr(fallback.heading)}</h1>`,
        fallback.imageUrl
          ? `<img src="${escAttr(fallback.imageUrl)}" alt="${escAttr(fallback.heading)}" />`
          : "",
        fallback.text ? `<p>${escAttr(fallback.text)}</p>` : "",
        "<nav>",
        ...Object.values(PUBLIC_PAGE_META).map(
          (item) => `<a href="${escAttr(item.path)}">${escAttr(item.title)}</a>`,
        ),
        "</nav>",
        "</main></noscript>",
      ].join("")
    : "";
  return { head, body };
}
