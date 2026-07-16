import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import type { Visit } from '@/services/database';

export interface GlobeMapProps {
  visits: Visit[];
  darkMode?: boolean;
}

export default function GlobeMap({ visits, darkMode = true }: GlobeMapProps) {
  const webViewRef = useRef<WebView>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);

  const MAPTILER_API_KEY = process.env.EXPO_PUBLIC_MAPTILER_API_KEY || '';
  const darkStyle = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
  const lightStyle = 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';

  const mapStyle = MAPTILER_API_KEY
    ? (darkMode
        ? `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${MAPTILER_API_KEY}`
        : `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_API_KEY}`)
    : (darkMode ? darkStyle : lightStyle);

  const mapHtml = useMemo(() => {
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
    var map = new maplibregl.Map({
      container: 'map',
      style: '${mapStyle}',
      center: [10, 20],
      zoom: 1.5,
      pitch: 0,
      attributionControl: false
    });

    map.on('load', function() {
      window.ReactNativeWebView.postMessage(JSON.stringify({type: 'mapLoaded'}));
    });

    function formatTime(ms) {
      if (!ms) return '';
      var d = new Date(ms);
      return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
    }

    function formatDate(ms) {
      if (!ms) return '';
      var d = new Date(ms);
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
    }

    function formatDuration(arrivalMs, departureMs) {
      if (!arrivalMs || !departureMs) return '';
      var diff = Math.abs(departureMs - arrivalMs);
      var mins = Math.floor(diff / 60000);
      if (mins < 60) return mins + 'min';
      var hrs = Math.floor(mins / 60);
      var remMins = mins % 60;
      return hrs + 'h ' + remMins + 'min';
    }

    var popup = new maplibregl.Popup({ closeButton: true, maxWidth: '240px', offset: 10 });

    function updateHeatmap(visitsData) {
      if (!map.loaded()) return;

      var geojson = {
        type: 'FeatureCollection',
        features: visitsData.map(function(v, i) {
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
        map.addSource('visits-source', {
          type: 'geojson',
          data: geojson
        });

        map.addLayer({
          id: 'visits-heatmap',
          type: 'heatmap',
          source: 'visits-source',
          paint: {
            'heatmap-weight': 1,
            'heatmap-intensity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              0, 1,
              9, 3
            ],
            'heatmap-color': [
              'interpolate',
              ['linear'],
              ['heatmap-density'],
              0, 'rgba(33,102,172,0)',
              0.2, 'rgb(103,169,207)',
              0.4, 'rgb(209,229,240)',
              0.6, 'rgb(253,219,199)',
              0.8, 'rgb(239,138,98)',
              1, 'rgb(178,24,43)'
            ],
            'heatmap-radius': [
              'interpolate',
              ['linear'],
              ['zoom'],
              0, 6,
              9, 20
            ],
            'heatmap-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              7, 1,
              12, 0
            ]
          }
        });
        
        map.addLayer({
          id: 'visits-point',
          type: 'circle',
          source: 'visits-source',
          paint: {
            'circle-radius': 4,
            'circle-color': 'rgba(178,24,43,0.8)',
            'circle-stroke-color': 'white',
            'circle-stroke-width': 1,
            'circle-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              7, 0,
              12, 1
            ]
          }
        });

        map.on('click', 'visits-point', function(e) {
          var props = e.features[0].properties;
          var name = props.place_name || 'Visit #' + (props.index + 1);
          var addr = props.address || '';
          var dateStr = '';
          var timeStr = '';
          var dur = '';
          if (props.arrival_time) {
             dateStr = formatDate(props.arrival_time);
          }
          if (props.arrival_time && props.departure_time) {
             timeStr = formatTime(props.arrival_time) + ' — ' + formatTime(props.departure_time);
             dur = formatDuration(props.arrival_time, props.departure_time);
          }

          popup.setLngLat(e.features[0].geometry.coordinates)
            .setHTML(
              '<div>' +
              '<div class="popup-name">' + name + '</div>' +
              (addr ? '<div class="popup-address">' + addr + '</div>' : '') +
              (dateStr ? '<div class="popup-time" style="margin-bottom: 2px;">' + dateStr + '</div>' : '') +
              (timeStr ? '<div class="popup-time">' + timeStr + ' (' + dur + ')</div>' : '') +
              '</div>'
            )
            .addTo(map);
        });
        
        map.on('mouseenter', 'visits-point', function () { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'visits-point', function () { map.getCanvas().style.cursor = ''; });
      }
    }
  </script>
</body>
</html>`;
  }, [mapStyle, darkMode]);

  useEffect(() => {
    if (mapReady && visits.length > 0 && webViewRef.current) {
      const encoded = encodeURIComponent(JSON.stringify(visits));
      webViewRef.current.injectJavaScript(`
        if (typeof updateHeatmap === 'function') {
          updateHeatmap(JSON.parse(decodeURIComponent("${encoded}")));
        }
        true;
      `);
    }
  }, [visits, mapReady]);

  const onMessage = useCallback((event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'mapLoaded') {
        setMapReady(true);
      }
    } catch (e) {
      console.error('[GlobeMap] Failed to parse message', e);
    }
  }, []);

  return (
    <View style={styles.container}>
      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B9FFF" />
        </View>
      )}
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: mapHtml }}
        style={styles.webview}
        onLoad={() => setIsLoading(false)}
        onMessage={onMessage}
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
});
