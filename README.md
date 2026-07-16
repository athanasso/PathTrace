# PathTrace

A privacy-first personal location timeline app for Android, built with React Native and Expo. Track your daily movements, view your history on an interactive map, and import your Google Maps Timeline — all stored locally on your device.

<br/>

## Features

- **Smart Native Tracking** — A custom Android Native Module tracks your location in the background with zero battery drain when `STILL`. Automatically wakes a Foreground GPS Service upon movement and writes directly to a native SQLite database. Automatically retroactively detects visits (places you stayed at for 5+ minutes) with reverse geocoding.

- **Interactive Map** — Full-screen map powered by [MapLibre GL JS](https://maplibre.org/) showing your daily path as color-coded polylines (by transport mode) and visit markers with popup details. Visit points use native WebGL Symbol and Circle layers for flawless, lag-free panning and zooming.

- **Timeline View** — Chronological vertical timeline of your day showing visits (place name, address, time range, duration) and route segments (transport mode, distance, duration).

- **Globe View** — A stunning 3D-like global heatmap mapping out every single place you've ever visited globally. Zoom in to resolve the heatmap into individual tappable points with popup info (date, time, address).

- **Google Takeout Import** — Import your existing Google Maps Timeline data from a Google Takeout export. Supports both `Records.json` and KML formats, including semantic location history (both old and new "on-device" formats). Screen stays awake automatically during large JSON parsing.

- **Date Navigation** — Clean, 5-day sliding window horizontal date strip that snaps your selected date to the far right, eliminating screen clutter and annoying auto-scroll jitter. 

- **100% Local & Private** — All data is stored in a local SQLite database on your device. Nothing is sent to any server.

<br/>

## Screenshots

_Coming soon_

<br/>

## Tech Stack

| Technology | Purpose |
|---|---|
| [Expo SDK 57](https://docs.expo.dev/) | App framework |
| [expo-router](https://docs.expo.dev/router/introduction/) | File-based navigation with NativeTabs |
| [PathTraceTracker (Custom Native Module)](#) | Hooks into Android `ActivityRecognition` & `ForegroundService` |
| [expo-sqlite](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/) | Local SQLite database |
| [expo-keep-awake](https://docs.expo.dev/versions/latest/sdk/keep-awake/) | Prevents screen sleep during heavy imports |
| [react-native-webview](https://github.com/nickvdyck/react-native-webview) | Hosts MapLibre GL JS map |
| [MapLibre GL JS](https://maplibre.org/) | Map rendering (free CARTO basemaps) |
| [react-native-reanimated](https://docs.swmansion.com/react-native-reanimated/) | Animations |
| [expo-document-picker](https://docs.expo.dev/versions/v57.0.0/sdk/document-picker/) | File selection for imports |

<br/>

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- Android device or emulator

### Install

```bash
git clone https://github.com/your-username/PathTrace.git
cd PathTrace
npm install
```

### Configure (optional)

For premium MapTiler map styles, create a `.env` file:

```env
EXPO_PUBLIC_MAPTILER_API_KEY=your_maptiler_api_key
```

> Without a key, the app uses free [CARTO basemaps](https://carto.com/basemaps/) (dark-matter / voyager) which work great and require no API key.

### Run

```bash
npx expo start --android
```

<br/>

## Project Structure

```
src/
├── app/
│   ├── _layout.tsx          # Root layout with providers
│   ├── index.tsx            # Timeline tab
│   ├── map.tsx              # Map tab
│   └── settings.tsx         # Settings tab
├── components/
│   ├── map/
│   │   └── PathTraceMap.tsx  # MapLibre WebView map
│   ├── DateStrip.tsx         # Horizontal date picker
│   ├── TimelineCard.tsx      # Visit & route cards
│   ├── TrackingFAB.tsx       # Tracking toggle button
│   ├── StatsCard.tsx         # Statistics display
│   └── ImportModal.tsx       # Google Takeout import
├── contexts/
│   ├── database-context.tsx  # SQLite provider
│   ├── date-context.tsx      # Shared date state
│   └── location-context.tsx  # Tracking state
├── hooks/
│   └── use-day-data.ts       # Day data fetcher
├── modules/
│   └── pathtrace-tracker/    # Custom Native Tracking Module (Kotlin/Expo)
├── services/
│   ├── database.ts           # SQLite schema & queries
│   ├── location-tracking.ts  # Background location task
│   └── google-import.ts      # Takeout JSON/KML parser
└── constants/
    └── theme.ts              # Colors, spacing, transport colors
```

<br/>

## How It Works

### Smart Native Location Tracking

Background tracking relies on a custom Native Expo Module (`pathtrace-tracker`) using Android's `ActivityRecognition` API. When the phone detects you are `STILL`, it powers off the GPS tracker entirely to save battery. The exact moment you start moving (`WALKING`, `RUNNING`, `ON_BICYCLE`, `IN_VEHICLE`), the module launches a `ForegroundService` and natively writes raw GPS points directly into the SQLite database. When you open the app, it processes these points retroactively to generate Visits (time gaps > 5 mins) and Route Segments automatically.

### Map Rendering

The map uses MapLibre GL JS loaded inside a `react-native-webview`. Communication between React Native and the map happens via `postMessage` / `injectJavaScript`. This avoids the need for `react-native-maps` and a Google Maps API key while providing smooth, interactive maps with polylines and markers.

### Google Takeout Import

Supports two formats from Google Takeout:
- **Records.json** — Raw location history with `latitudeE7` / `longitudeE7` coordinates
- **Semantic Location History** — Per-month JSON files with `placeVisit` and `activitySegment` objects
- **KML** — Standard KML with `<Placemark>` and `<coordinates>` elements

👉 **[Read the step-by-step guide on how to export your timeline data here.](IMPORT_GUIDE.md)**

<br/>

## Database Schema

| Table | Key Columns |
|---|---|
| `location_points` | `latitude`, `longitude`, `timestamp`, `source`, `activity_type` |
| `visits` | `latitude`, `longitude`, `arrival_time`, `departure_time`, `place_name`, `address` |
| `route_segments` | `start_time`, `end_time`, `transport_mode`, `distance_meters` |

All tables have a `source` column (`'live'` or `'import'`) so you can delete imported data without losing live-tracked data.

<br/>

## License

[MIT](LICENSE)
