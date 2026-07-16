import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { TransportColors } from '@/constants/theme';
import type { LocationPoint, Visit } from '@/services/database';

export interface PathTraceMapProps {
  points: LocationPoint[];
  visits: Visit[];
  userLocation?: { latitude: number; longitude: number } | null;
  darkMode?: boolean;
  onVisitPress?: (visit: Visit) => void;
  onMapReady?: () => void;
}

export interface PathTraceMapRef {
  centerOnLocation: (lat: number, lng: number, zoom?: number) => void;
  fitToPoints: () => void;
}

function PathTraceMapComponent(
  {
    points,
    visits,
    userLocation,
    darkMode = true,
    onVisitPress,
    onMapReady,
  }: PathTraceMapProps,
  ref: React.Ref<PathTraceMapRef>
) {
  const webViewRef = useRef<WebView>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);

  // Default center: use user location if available, otherwise start zoomed out
  const initialCenter = userLocation ?? { latitude: 0, longitude: 0 };
  const initialZoom = userLocation ? 12 : 2;

  useImperativeHandle(ref, () => ({
    centerOnLocation: (lat: number, lng: number, zoom = 14) => {
      if (mapReady && webViewRef.current) {
        webViewRef.current.injectJavaScript(`
          map.flyTo({ center: [${lng}, ${lat}], zoom: ${zoom}, duration: 1500 });
          true;
        `);
      }
    },
    fitToPoints: () => {
      if (mapReady && webViewRef.current) {
        webViewRef.current.injectJavaScript(`
          fitToData();
          true;
        `);
      }
    },
  }), [mapReady]);

  const MAPTILER_API_KEY = process.env.EXPO_PUBLIC_MAPTILER_API_KEY || '';
  const darkStyle = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
  const lightStyle = 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';

  const mapStyle = MAPTILER_API_KEY
    ? (darkMode
        ? `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${MAPTILER_API_KEY}`
        : `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_API_KEY}`)
    : (darkMode ? darkStyle : lightStyle);

  const transportColorsJSON = JSON.stringify(TransportColors);

  const mapHtml = useMemo(() => {
    const initLat = initialCenter.latitude;
    const initLng = initialCenter.longitude;

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <link href="https://unpkg.com/maplibre-gl@4.1.2/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@4.1.2/dist/maplibre-gl.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { margin: 0; padding: 0; overflow: hidden; }
    #map { width: 100%; height: 100vh; background: ${darkMode ? '#0A1628' : '#E8F4FD'}; }
    .maplibregl-ctrl-attrib { display: none !important; }
    .maplibregl-ctrl-logo { display: none !important; }
    .maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right { display: none !important; }
    .marker-visit {
      width: 32px; height: 32px;
      cursor: pointer;
      transition: transform 0.2s ease;
    }
    .marker-visit:hover { transform: scale(1.15); }
    .marker-user {
      width: 18px; height: 18px;
      background: #3B9FFF;
      border: 3px solid #fff;
      border-radius: 50%;
      box-shadow: 0 0 0 4px rgba(59,159,255,0.25), 0 2px 8px rgba(0,0,0,0.3);
    }
    .maplibregl-popup-content {
      background: ${darkMode ? '#141417' : '#fff'} !important;
      border-radius: 14px !important;
      padding: 14px !important;
      box-shadow: 0 8px 24px rgba(0,0,0,0.4) !important;
      border: 1px solid ${darkMode ? '#2E3135' : '#E5E7EB'} !important;
    }
    .maplibregl-popup-tip {
      border-top-color: ${darkMode ? '#141417' : '#fff'} !important;
    }
    .maplibregl-popup-close-button {
      color: ${darkMode ? '#B0B4BA' : '#60646C'} !important;
      font-size: 20px !important;
      right: 8px !important;
      top: 6px !important;
    }
    .popup-name {
      font-family: -apple-system, system-ui, sans-serif;
      font-size: 14px; font-weight: 700;
      color: ${darkMode ? '#ffffff' : '#000000'};
      margin-bottom: 4px; padding-right: 16px;
    }
    .popup-address {
      font-family: -apple-system, system-ui, sans-serif;
      font-size: 12px;
      color: ${darkMode ? '#B0B4BA' : '#60646C'};
      margin-bottom: 6px;
    }
    .popup-time {
      font-family: -apple-system, system-ui, sans-serif;
      font-size: 11px; font-weight: 600;
      color: ${darkMode ? '#3B9FFF' : '#208AEF'};
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var TRANSPORT_COLORS = ${transportColorsJSON};
    var isDark = ${darkMode ? 'true' : 'false'};
    var map = new maplibregl.Map({
      container: 'map',
      style: '${mapStyle}',
      center: [${initLng}, ${initLat}],
      zoom: ${initialZoom},
      attributionControl: false,
    });

    var currentMarkers = [];
    var polylineSourceAdded = false;

    // clearMarkers and createVisitPinSVG removed; visits are now a native MapLibre layer

    function formatTime(ms) {
      var d = new Date(ms);
      return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
    }

    function formatDuration(arrivalMs, departureMs) {
      var diff = Math.abs(departureMs - arrivalMs);
      var mins = Math.floor(diff / 60000);
      if (mins < 60) return mins + 'min';
      var hrs = Math.floor(mins / 60);
      var remMins = mins % 60;
      return hrs + 'h ' + remMins + 'min';
    }

    var popup = new maplibregl.Popup({ closeButton: true, maxWidth: '240px', offset: 10 });

    function updateVisits(visitsData) {
      if (!map.loaded()) return;

      var geojson = {
        type: 'FeatureCollection',
        features: (visitsData || []).map(function(v, i) {
          return {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [v.longitude, v.latitude] },
            properties: {
              index: i,
              place_name: v.place_name || '',
              address: v.address || '',
              arrival_time: v.arrival_time || 0,
              departure_time: v.departure_time || 0
            }
          };
        })
      };

      if (map.getSource('visits-source')) {
        map.getSource('visits-source').setData(geojson);
      } else {
        map.addSource('visits-source', { type: 'geojson', data: geojson });
        map.addLayer({
          id: 'visits-layer',
          type: 'symbol',
          source: 'visits-source',
          layout: {
            'icon-image': 'visit-pin',
            'icon-anchor': 'bottom',
            'icon-allow-overlap': true
          }
        });

        map.on('click', 'visits-layer', function(e) {
          var props = e.features[0].properties;
          var name = props.place_name || 'Visit #' + (props.index + 1);
          var addr = props.address || '';
          var timeStr = formatTime(props.arrival_time) + ' — ' + formatTime(props.departure_time);
          var dur = formatDuration(props.arrival_time, props.departure_time);

          popup.setLngLat(e.features[0].geometry.coordinates)
            .setHTML(
              '<div>' +
              '<div class="popup-name">' + name + '</div>' +
              (addr ? '<div class="popup-address">' + addr + '</div>' : '') +
              '<div class="popup-time">' + timeStr + ' (' + dur + ')</div>' +
              '</div>'
            )
            .addTo(map);

          window.ReactNativeWebView.postMessage(JSON.stringify({type: 'visitPress', index: props.index}));
        });
        
        map.on('mouseenter', 'visits-layer', function () { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'visits-layer', function () { map.getCanvas().style.cursor = ''; });
      }
    }

    function updateUserLocation(userLoc) {
      // Remove existing user marker
      currentMarkers = currentMarkers.filter(function(m) {
        if (m._element && m._element.className === 'marker-user') {
          m.remove();
          return false;
        }
        return true;
      });

      if (userLoc) {
        var userEl = document.createElement('div');
        userEl.className = 'marker-user';
        var userMarker = new maplibregl.Marker({ element: userEl })
          .setLngLat([userLoc.longitude, userLoc.latitude])
          .addTo(map);
        currentMarkers.push(userMarker);
      }
    }

    function updatePolylines(segments) {
      // Remove existing polyline layers and sources
      if (polylineSourceAdded) {
        for (var s = 0; s < 50; s++) {
          var layerId = 'route-layer-' + s;
          var outlineId = 'route-outline-' + s;
          var sourceId = 'route-source-' + s;
          if (map.getLayer(layerId)) map.removeLayer(layerId);
          if (map.getLayer(outlineId)) map.removeLayer(outlineId);
          if (map.getSource(sourceId)) map.removeSource(sourceId);
        }
      }

      if (!segments || segments.length === 0) {
        polylineSourceAdded = false;
        return;
      }

      segments.forEach(function(seg, idx) {
        var sourceId = 'route-source-' + idx;
        var outlineId = 'route-outline-' + idx;
        var layerId = 'route-layer-' + idx;
        var mode = seg.mode || 'unknown';
        var colorKey = isDark ? 'dark' : 'light';
        var tc = TRANSPORT_COLORS[mode];
        var color = tc ? tc[colorKey] : (isDark ? '#64748B' : '#94A3B8');

        map.addSource(sourceId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: seg.coords
            }
          }
        });

        map.addLayer({
          id: outlineId,
          type: 'line',
          source: sourceId,
          paint: {
            'line-color': '#000',
            'line-width': 8,
            'line-opacity': 0.25
          }
        });

        map.addLayer({
          id: layerId,
          type: 'line',
          source: sourceId,
          paint: {
            'line-color': color,
            'line-width': 5,
            'line-opacity': 1
          },
          layout: {
            'line-cap': 'round',
            'line-join': 'round'
          }
        });
      });

      polylineSourceAdded = true;
    }

    function fitToData() {
      // Gather all coordinates from sources
      var allCoords = [];
      for (var s = 0; s < 50; s++) {
        var src = map.getSource('route-source-' + s);
        if (src && src._data && src._data.geometry && src._data.geometry.coordinates) {
          allCoords = allCoords.concat(src._data.geometry.coordinates);
        }
      }
      // Include visit markers from GeoJSON
      var visitSrc = map.getSource('visits-source');
      if (visitSrc && visitSrc._data && visitSrc._data.features) {
        visitSrc._data.features.forEach(function(f) {
          if (f.geometry && f.geometry.coordinates) {
            allCoords.push(f.geometry.coordinates);
          }
        });
      }

      if (allCoords.length === 0) return;
      if (allCoords.length === 1) {
        map.flyTo({ center: allCoords[0], zoom: 15, duration: 1500 });
        return;
      }

      var bounds = new maplibregl.LngLatBounds(allCoords[0], allCoords[0]);
      allCoords.forEach(function(c) { bounds.extend(c); });
      map.fitBounds(bounds, { padding: 60, maxZoom: 16, duration: 1500 });
    }

    map.on('load', function() {
      var color = isDark ? '#3B9FFF' : '#208AEF';
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="36" viewBox="0 0 24 28">' +
        '<path fill="' + color + '" stroke="#fff" stroke-width="1.5" d="M12 2C7.58 2 4 5.58 4 10c0 6.08 8 16 8 16s8-9.92 8-16c0-4.42-3.58-8-8-8z"/>' +
        '<circle cx="12" cy="10" r="4" fill="#fff" opacity="0.9"/>' +
        '<circle cx="12" cy="10" r="2.2" fill="' + color + '" opacity="0.7"/>' +
        '</svg>';
      
      var img = new Image();
      img.onload = function() {
        if (!map.hasImage('visit-pin')) {
          map.addImage('visit-pin', img);
        }
        window.ReactNativeWebView.postMessage(JSON.stringify({type: 'mapReady'}));
      };
      img.onerror = function() {
        // Fallback if image fails
        window.ReactNativeWebView.postMessage(JSON.stringify({type: 'mapReady'}));
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  </script>
</body>
</html>`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [darkMode, mapStyle]);

  // Build polyline segments from points
  const polylineSegments = useMemo(() => {
    if (points.length < 2) return [];

    // Group consecutive points — split when gap > 10 min or > 2km
    const segments: { mode: string; coords: [number, number][] }[] = [];
    let current: { mode: string; coords: [number, number][] } = {
      mode: points[0].activity_type || 'unknown',
      coords: [[points[0].longitude, points[0].latitude]],
    };

    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const pt = points[i];
      const timeDiff = pt.timestamp - prev.timestamp;
      const mode = pt.activity_type || 'unknown';

      // Split if time gap > 10 minutes or mode changes
      if (timeDiff > 10 * 60 * 1000 || mode !== current.mode) {
        if (current.coords.length >= 2) {
          segments.push(current);
        }
        current = { mode, coords: [[pt.longitude, pt.latitude]] };
      } else {
        current.coords.push([pt.longitude, pt.latitude]);
      }
    }
    if (current.coords.length >= 2) {
      segments.push(current);
    }
    return segments;
  }, [points]);

  // Update map data when mapReady and data changes
  const prevVisitsStr = useRef('');
  const prevSegmentsStr = useRef('');

  useEffect(() => {
    if (mapReady && webViewRef.current) {
      const visitsJson = JSON.stringify(visits);
      const segmentsJson = JSON.stringify(polylineSegments);

      if (visitsJson !== prevVisitsStr.current || segmentsJson !== prevSegmentsStr.current) {
        prevVisitsStr.current = visitsJson;
        prevSegmentsStr.current = segmentsJson;

        const encVisits = encodeURIComponent(visitsJson);
        const encSegments = encodeURIComponent(segmentsJson);

        webViewRef.current.injectJavaScript(`
          updateVisits(JSON.parse(decodeURIComponent("${encVisits}")));
          updatePolylines(JSON.parse(decodeURIComponent("${encSegments}")));
          setTimeout(fitToData, 500);
          true;
        `);
      }
    }
  }, [visits, polylineSegments, mapReady]);

  // Update user location
  useEffect(() => {
    if (mapReady && webViewRef.current) {
      const userLocJson = userLocation ? JSON.stringify(userLocation) : 'null';
      webViewRef.current.injectJavaScript(`
        updateUserLocation(${userLocJson});
        true;
      `);
    }
  }, [userLocation, mapReady]);

  const handleMessage = useCallback(
    (event: any) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data.type === 'mapReady') {
          setIsLoading(false);
          setMapReady(true);
          onMapReady?.();
        } else if (data.type === 'visitPress' && onVisitPress) {
          const visit = visits[data.index];
          if (visit) onVisitPress(visit);
        }
      } catch {
        // Silently ignore
      }
    },
    [onMapReady, onVisitPress, visits]
  );

  const webViewSource = useMemo(() => ({ html: mapHtml }), [mapHtml]);

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={webViewSource}
        style={styles.webview}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
      />
      {isLoading && (
        <View style={[styles.loadingOverlay, { backgroundColor: darkMode ? '#0A1628' : '#E8F4FD' }]}>
          <ActivityIndicator size="large" color="#3B9FFF" />
        </View>
      )}
    </View>
  );
}

export const PathTraceMap = forwardRef<PathTraceMapRef, PathTraceMapProps>(PathTraceMapComponent);

const styles = StyleSheet.create({
  container: { flex: 1 },
  webview: { flex: 1, backgroundColor: 'transparent' },
  loadingOverlay: {
    ...(StyleSheet.absoluteFill as any),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
