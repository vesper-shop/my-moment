import { describe, expect, it } from "vite-plus/test";
import { privatePageMeta, publicPageMeta, socialMeta } from "../seo";

describe("social metadata", () => {
  it("describes public pages with a dated preview image", () => {
    const meta = publicPageMeta("atlas");
    expect(meta).toContainEqual({ title: "Atlas — My Moment" });
    expect(meta).toContainEqual({
      property: "og:url",
      content: "https://moment.you-find.me/atlas",
    });
    expect(meta).toContainEqual({ property: "og:type", content: "website" });
    expect(meta).toContainEqual({
      name: "twitter:image",
      content: expect.stringMatching(/\/api\/og\/atlas\?v=\d{4}-\d{2}-\d{2}$/),
    });
  });

  it("omits images when a page has none", () => {
    const meta = socialMeta({ title: "T", description: "D", path: "/x", type: "article" });
    expect(meta).toContainEqual({ property: "og:type", content: "article" });
    expect(meta.some((tag) => "property" in tag && tag.property === "og:image")).toBe(false);
  });

  it("keeps private pages out of search indexes", () => {
    expect(privatePageMeta("Draft")).toEqual([
      { title: "Draft — My Moment" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ]);
  });
});
