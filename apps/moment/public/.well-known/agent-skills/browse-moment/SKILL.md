---
name: browse-moment
description: Search photos, purchases, wishes, anime and films on moment.kawa.ee. Use when asked about photos by date, tag or place, or about these lists.
---

# Browse the moments

Every route is public and read-only.

- Photos: `GET https://moment.kawa.ee/api/photos` with `search`, `tags`, `tagMode` (`any` or
  `all`), `fromDate` and `toDate` (`YYYY-MM-DD`). Page with `cursor` from `nextCursor`.
- Tags with counts: `GET https://moment.kawa.ee/api/tags`
- Lists: `/api/haul`, `/api/wish`, `/api/media?kind=anime` and `/api/media?kind=film`

Image paths in responses are relative to `https://moment.kawa.ee`. Use `thumbnailUrl` unless the
original is needed, and cite `https://moment.kawa.ee/?photo=<id>`. Response shapes are in
`https://moment.kawa.ee/api/openapi.json`.
