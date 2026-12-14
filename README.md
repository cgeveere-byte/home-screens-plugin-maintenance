# home-screens-plugin-maintenance

Ordered maintenance list for Home Screens with conditional formatting.

Each row shows a Description and Last Completed date. The list is sorted oldest to most recent (ascending).

## Conditional formatting

Based on elapsed time since Last Completed versus a customizable target duration (days or hours):

- **Fresh**: no special formatting
- **Aging**: yellow row (darker yellow + light text in dark mode; lighter yellow + dark text in light mode)
- **Stale**: red row (same dark/light mode treatment)

Thresholds are percentages of the target (defaults: Aging at 75%, Stale at 100%).

## Item format

In the Items textarea:

```
# HVAC
Change filter|2026-10-01
Clean vents|2026-06-15|14d
# Plumbing
Check under sink|2026-11-20
```

- Lines starting with `#` are group headers
- Item lines: `Description|YYYY-MM-DD`
- Optional third field: per-item target (`30d`, `48h`, etc.)
- Global target duration + unit apply when no per-item target is given

## Build & install

```bash
npm install
npm run build
# then copy dist/bundle.js + manifest.json to the plugins directory on the Pi
```

Footer shows `v1.0.0` and the current time.
