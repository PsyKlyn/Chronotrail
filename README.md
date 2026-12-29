# Chronotrail MVP

Reads Android, iPhone and legacy Takeout exports. Android and iPhone paths are tested only on made-up samples.

A dark, local-first Google Maps Timeline JSON visualizer. It supports the current `semanticSegments` structure, legacy `timelineObjects`, and a few generic location-record arrays. The app normalizes supported records, lets users switch years and months, plots route points and visit markers, and plays through the calendar.

## Run locally

This is a dependency-light static app. From this directory, run:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

The Leaflet library and OpenStreetMap tiles are loaded from the internet. Timeline JSON parsing and rendering happen in the browser; the file is not sent to an application server.

## Import

1. In Google Maps Timeline, export/download the relevant Timeline JSON through Google's available export flow.
2. Open Chronotrail and choose **Import JSON**.
3. Choose the JSON file. The year selector will show the years detected in the data.

## Current parser coverage

- Current Google Maps export: `semanticSegments` visits, activity endpoints, and `timelinePath` points.
- Legacy Google Takeout: `timelineObjects` with `placeVisit` and `activitySegment`.
- Generic arrays: `locations`, `records`, `locationHistory`, and `timeline` when entries contain timestamps and coordinates.

Google has changed Timeline export formats over time. Some mobile exports may be split across multiple files or use different field names. This MVP is a first-pass parser, not a guarantee that every export variant is covered. If an export doesn't load, use a redacted sample (remove personal place names and exact coordinates) to extend the adapter.

## Known MVP limitations

- Distance is an estimate between normalized route points; it is not a certified trip distance.
- Activity endpoints are displayed, but the map does not reconstruct a detailed road path unless `timelinePath` / equivalent route points exist.
- The demo dataset is fictional and is clearly loaded only when the user chooses **Explore demo data**.
- OpenStreetMap tiles require an internet connection. Their standard public tile service is suitable for development/testing, not guaranteed high-volume production use.
- The app is client-side only; no account system, cloud storage, or server upload exists.
