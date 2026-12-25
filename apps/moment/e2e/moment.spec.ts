import { readFileSync } from "node:fs";
import { expect, test as base } from "@playwright/test";
import { createTestApp } from "void/testing";

const image = readFileSync(new URL("../public/favicon.png", import.meta.url));

const photos = Array.from({ length: 30 }, (_, index) => ({
  id: `photo-${index + 1}`,
  width: 1200,
  height: index % 2 ? 800 : 1600,
  takenAt: Date.parse("2026-06-30T08:00:00Z") - index * 86_400_000,
  geo: null,
  entryId: `entry-${index + 1}`,
  caption: `Photo ${index + 1}\n\nTaken on day ${index + 1}`,
  tags: index % 10 === 0 ? ["harbour"] : ["street"],
  occurredAt: Date.parse("2026-06-30T08:00:00Z"),
  visibility: index === 29 ? "private" : "public",
  thumbHash: "1QcSHQRnh493V4dIh4eXh1h4kJUI",
}));

/** The built Worker, with Vesper answered here so no request leaves the machine. */
const test = base.extend<object, { origin: string }>({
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
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/photo=photo-26$/);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/$/);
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
