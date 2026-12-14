# home-screens-plugin-maintenance

Ordered maintenance list for Home Screens with conditional formatting.

Each row shows a Description and Last Completed (date or days/hours since). The list is sorted oldest to most recent (ascending). On-display actions update the order immediately.

## Conditional formatting

Based on elapsed time since Last Completed versus a customizable target duration:

- **Fresh**: no special formatting
- **Aging**: yellow row (darker yellow + light text in dark mode; lighter yellow + dark text in light mode)
- **Stale**: red row (same dark/light mode treatment)

Thresholds can be either a percentage of the target or an absolute duration (days or hours). Mode is selectable per threshold in settings.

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

## On-display interactions

- Check icon: mark the item as Last Completed **today** (resorts the list). An Undo button appears for 5 minutes.
- Pencil icon: edit Last Completed as days + hours ago from now.
- Overrides are stored in localStorage and survive reloads. The original textarea remains the source for new items.

## Build & install

```bash
npm install
npm run build
# then copy dist/bundle.js + manifest.json to the plugins directory on the Pi
```

Footer shows `v1.0.1` and the last-updated time (when an item was marked or edited). No external service connection.
