import { describe, expect, it } from "vite-plus/test";
import { PHOTO } from "~/lib/__test__/photo";
import type { PhotoItem } from "~/types";
import { llmsTxt, photoJsonLd, rssXml, toJsonLd } from "../discovery";

const origin = "https://moment.example";

function photo(overrides: Partial<PhotoItem> = {}): PhotoItem {
  return {
    ...PHOTO,
    id: "photo-1",
    title: "Harbor [dusk]",
    tags: ["sea"],
    date: "2026-08-01T10:00:00.000Z",
    description: "Boats\nat <night> & rain",
    geo: { lat: 54.486, lng: -0.614 },
    place: "Whitby",
    ...overrides,
  };
}

describe("discovery documents", () => {
  it("escapes markdown link text and collapses descriptions in llms.txt", () => {
    const llms = llmsTxt([photo()], origin);
    expect(llms).toContain(
      "- [Harbor \\[dusk\\]](https://moment.example/?photo=photo-1): 2026-08-01 — Boats at <night> & rain (#sea)",
    );
  });

  it("lists the read-only API entry point before the content in llms.txt", () => {
    const llms = llmsTxt([photo()], origin);
    expect(llms).toContain("- [Anime](https://moment.example/api/media?kind=anime)");
    expect(llms.indexOf("## API")).toBeLessThan(llms.indexOf("## Moments"));
  });

  it("escapes XML in the RSS feed", () => {
    const rss = rssXml([photo()], origin);
    expect(rss).toContain("<description>Boats at &lt;night&gt; &amp; rain</description>");
    expect(rss).toContain("<category>sea</category>");
  });

  it("serializes JSON-LD without closing the script element", () => {
    const serialized = toJsonLd(photoJsonLd(photo(), origin));
    expect(serialized).not.toContain("</");
    expect(JSON.parse(serialized)).toMatchObject({
      "@type": "ImageObject",
      contentUrl: "https://moment.example/api/photos/photo/large?v=4f1d",
      encodingFormat: "image/jpeg",
      contentLocation: { name: "Whitby" },
      creditText: "Pleasure1234",
      copyrightNotice: "© Pleasure1234",
      license: "https://creativecommons.org/licenses/by-nc/4.0/",
      acquireLicensePage: "https://kawa.ee/",
    });
  });
});
