# my-moment

Personal moments — [moment.kawa.ee](https://moment.kawa.ee)

## Stack

Vite+ · Void · SolidJS · TypeScript · TailwindCSS v4 · Hono · TanStack Router · Cloudflare Workers · KV · Mapbox · giscus

## Features

- **Gallery** — the public photos of the [Vesper](https://noted-this.date) journal @yiming1234, in masonry and list views
- **Atlas** — every photo on a map and on a calendar
- **Collection** — playlists, anime, and films
- **Guestbook** — GitHub Discussions through giscus, above the notes kept from the old guestbook
- **Haul / Wishlist** — purchases and wants

Collection, haul and wishlist are static data in `apps/moment/src/data/collection.json`, with their
images in `apps/moment/public/img/`; edit them in the repository.

## Data

Photos live in Vesper. The worker reads them with a my-auth personal token (`VESPER_TOKEN`, scope
`photos:read` only), shows only
entries made public there, and caches the list for five minutes. The header card shows the
token's workspace (`GET /api/workspace`, cached for an hour) and links to
`https://<handle>.noted-this.date/`. The site has no sign-in and no writes: add, edit and delete
photos in Vesper.

## API

Read-only, under `/api`, open to browsers on any site, described by
[`/api/openapi.json`](https://moment.kawa.ee/api/openapi.json). kawa.ee lists the newest photos from it.

```sh
curl https://moment.kawa.ee/api/photos?search=edinburgh
```

`/llms.txt` and `/.well-known/api-catalog` list these entry points. The home page answers
`Accept: text/markdown` with `llms.txt`.

## Tests

`pnpm coverage` runs the unit tests and fails below 80%. `pnpm e2e` builds the Worker and drives it in Chromium with
Vesper mocked, so neither the network nor the live cache is touched.

## Performance

`pnpm perf` checks the Lighthouse budgets on the live site; it needs the global `lhci` (`npm:@lhci/cli`).

## References

- [Pleasurecruise/my-memos](https://github.com/Pleasurecruise/my-memos) — workspace layout, UI package, theming, and Cloudflare patterns
- [dogxii/iGoods](https://github.com/dogxii/iGoods) — Haul item model, ratings, and filtering
- [dogxii/astro-doge](https://github.com/dogxii/astro-doge) — Guestbook interactions and emoji packs

## License

[AGPL-v3](LICENSE)
