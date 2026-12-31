import { readFileSync } from "node:fs";
import { expect, test as base } from "@playwright/test";
import { createTestApp } from "void/testing";

const image = readFileSync(new URL("../public/favicon.png", import.meta.url));

const photos = Array.from({ length: 30 }, (_, index) => ({
  id: `photo-${index + 1}`,
  version: "4f1d",
  width: 1200,
  height: index % 2 ? 800 : 1600,
  takenAt: Date.parse("2026-06-30T08:00:00Z") - index * 86_400_000,
  offset: 60,
  geo: index === 1 ? { lat: 54.4863, lng: -0.6133 } : null,
  altitude: index === 1 ? 12.4 : null,
  place: index % 2 ? "Whitby" : null,
  exif: {
    camera: index % 2 ? "Apple iPhone 17" : null,
    lens: null,
    focalLength: null,
    focalLength35: index % 2 ? 26 : null,
    fNumber: index % 2 ? 1.6 : null,
    exposure: null,
    exposureBias: null,
    iso: null,
    film: null,
  },
  entryId: `entry-${index + 1}`,
  caption: `Photo ${index + 1}\n\nTaken on day ${index + 1}`,
  tags: index % 10 === 0 ? ["harbour"] : ["street"],
  occurredAt: Date.parse("2026-06-30T08:00:00Z"),
  visibility: index === 29 ? "private" : "public",
  thumbHash: "1QcSHQRnh493V4dIh4eXh1h4kJUI",
}));

/** The built Worker, with Vesper answered here so no request leaves the machine. */
const test = base.extend<object, { origin: string }>({
  permissions: ["clipboard-write"],
  origin: [
    async ({}, use) => {
      const { fetch } = globalThis;
      globalThis.fetch = async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input);
        if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return fetch(input, init);
        if (url.pathname === "/api/photos") return Response.json({ photos, next: null });
        if (url.pathname === "/api/workspace")
          return Response.json({
            workspace: { handle: "yiming" },
            profile: { name: "Yiming", image: null },
          });
        return new Response(image, { headers: { "content-type": "image/png" } });
      };
      const app = await createTestApp({ vars: { VESPER_TOKEN: "test" } });
      await use(app.url.origin);
      await app.dispose();
      globalThis.fetch = fetch;
    },
    { scope: "worker" },
  ],
  baseURL: async ({ origin }, use) => use(origin),
});

test("the gallery shows public photos and loads the rest on scroll", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("29 photos")).toBeVisible();
  await expect(page.getByRole("img", { name: "Photo 1", exact: true })).toBeVisible();
  await expect(async () => {
    await page.mouse.wheel(0, 4000);
    await expect(page.getByRole("img", { name: "Photo 29" })).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(page.getByRole("img", { name: "Photo 30" })).toHaveCount(0);
});

test("a shared link opens its photo and the keyboard moves through the viewer", async ({
  page,
}) => {
  await page.goto("/?photo=photo-27");
  await expect(page.getByText(/^27 \/ \d+$/)).toBeVisible();
  await expect(page).toHaveTitle("Photo 27 — My Moment");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", /photo=photo-27$/);
  await expect(page.locator("meta[property='og:title']")).toHaveAttribute(
    "content",
    "Photo 27 — My Moment",
  );
  await expect(page.getByRole("dialog")).toBeFocused();
  await page.getByRole("button", { name: "Share photo" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/photo=photo-26$/);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/$/);
  await expect(page).toHaveTitle("My Moment — 私の瞬間");
  await expect(page.locator("link[rel=canonical]")).toHaveCount(0);
});

test("recorded and missing details of a photo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("img", { name: "Photo 2", exact: true }).click();
  const viewer = page.getByRole("dialog", { name: "Photo 2" });
  await expect(viewer.getByText("Whitby")).toBeVisible();
  await expect(viewer.getByRole("link", { name: "Open in Google Maps" })).toHaveAttribute(
    "href",
    /query=54\.4863,-0\.6133$/,
  );
  await expect(viewer.getByText("June 29, 2026 at 9:00:00 AM")).toBeVisible();
  await expect(viewer.getByText("Monday · UTC+1")).toBeVisible();
  await expect(viewer.getByText("Apple iPhone 17")).toBeVisible();
  await expect(viewer.getByText("1.0 MP · 3:2")).toBeVisible();
  await expect(viewer.getByText("Brightness")).toBeVisible();
  await expect(viewer.getByRole("img", { name: "Histogram" }).locator("path")).toHaveCount(3);
  await expect(viewer.getByRole("img", { name: "Photo 2", exact: true })).toHaveAttribute(
    "src",
    /\/large\?v=4f1d$/,
  );

  await viewer.getByRole("button", { name: "Open Photo 3", exact: true }).click();
  await expect(page).toHaveURL(/photo=photo-3$/);
  const bare = page.getByRole("dialog", { name: "Photo 3" });
  await expect(bare.getByText("Date")).toBeAttached();
  await expect(bare.getByText("Place")).toHaveCount(0);
  await expect(bare.getByText("Camera")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("filtering by a tag narrows the gallery until it is cleared", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle filters" }).click();
  await page.getByRole("button", { name: "harbour 3" }).click();
  await expect(page.getByText("3 matching")).toBeVisible();
  await expect(page.getByRole("img", { name: "Photo 2", exact: true })).toHaveCount(0);
});

for (const path of ["/collection", "/haul", "/wish", "/messages"]) {
  test(`${path} opens without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto(path);
    expect(response!.status()).toBe(200);
    await expect(page.getByRole("main")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("the theme choice survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
});

test("only assets that exist are cached for a year", async ({ page }) => {
  const script = page.waitForResponse((response) => /\/assets\/.+\.js$/.test(response.url()));
  await page.goto("/");
  expect((await script).headers()["cache-control"]).toContain("immutable");
  const missing = await page.request.get("/assets/missing.js");
  expect(missing.status()).toBe(404);
  expect(JSON.stringify(missing.headers())).not.toContain("immutable");
});
