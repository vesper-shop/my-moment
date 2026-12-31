# Design

My Moment uses the components, type, radii, shadows and motion of `@my-design/ui`, documented at https://design.kawa.ee/. This page covers only what My Moment changes: its colors.

## Colors

`apps/moment/src/styles/theme.css` replaces the package's color tokens, for light in `:root` and for dark in `.dark`. It is the only file with raw color values.

- Light is warm fog: hue 86–95, chroma at most 0.015. Dark is a near-black with a trace of warmth: hue 65–75, chroma 0.006. More chroma on a dark surface reads as olive.
- Controls are drawn in ink. The primary button, the selected option and today in the calendar use the text color; hover and the current page use the muted surface. The photos stay the only strong color on the page.
- Terracotta, `--color-accent`, points something out: a place on a map, the selected day, active filters behind a closed panel and the Amazing rating. It is never a button, a hover state or body text.
- The focus ring is the secondary text color, so it does not compete with the photos.
- `--color-info` is the one token the package does not have. It marks the God Tier rating.

Text meets 4.5:1 on the page background in both modes.

## Surfaces

Cards are flat, with one line around them. Only menus, dialogs and the controls over the map have a shadow, and only the header and the map controls blur what is behind them.
