import React, { useRef, useCallback, useMemo, useState } from 'react';
import { I18nManager, View, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, IconButton } from '../ui';
import { X, Satellite } from '../ui/icons';
import { useTheme } from '../../theme';

import { tr } from '../../services/i18n';
// ── Build the full Leaflet HTML page ────────────────────────────────────────
function buildMapHtml(boundaryGeoJson, existingPolygon, k) {
  // Convert GeoJSON boundary coords [lng, lat] → Leaflet [lat, lng]
  const coords = boundaryGeoJson?.coordinates?.[0] || [];
  const leafletBoundary = coords.map(([lng, lat]) => [lat, lng]);

  // Centre = centroid of boundary
  const lats = leafletBoundary.map(p => p[0]);
  const lngs = leafletBoundary.map(p => p[1]);
  const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;

  // Existing drawn polygon (if user already drew one this session)
  const existingJs = existingPolygon && existingPolygon.length >= 3
    ? `var existing = ${JSON.stringify(existingPolygon)}; existing.forEach(function(pt){ addPoint(pt[0], pt[1]); });`
    : '';

  // Map UI text, translated here and passed into the WebView page.
  const dir = I18nManager.isRTL ? 'rtl' : 'ltr';
  const T = JSON.stringify({
    start: tr('Tap to draw your bamboo area'),
    one: tr('Add 1 more point'),
    many: tr('Add {{n}} more points'),
    ready: tr('{{n}} points — tap Confirm when done'),
    min: tr('Add at least 3 points first'),
  });

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body, #map { width: 100%; height: 100%; }
  #toolbar {
    position: absolute; bottom: 0; left: 0; right: 0; z-index: 1000;
    background: ${k.surface};
    border-top: 1px solid ${k.border};
    display: flex; flex-direction: row; align-items: center;
    padding: 10px 12px; gap: 8px;
  }
  .btn {
    flex: 1; padding: 10px 6px; border-radius: 8px; border: none;
    font-size: 14px; font-weight: 600; cursor: pointer; min-height: 44px; font-family: -apple-system, Roboto, sans-serif;
  }
  .btn-primary { background: ${k.primary}; color: ${k.onPrimary}; }
  .btn-secondary { background: ${k.soft}; color: ${k.onSoft}; }
  .btn-danger { background: ${k.errorSoft}; color: ${k.error}; }
  #info {
    position: absolute; top: 10px; left: 50%; transform: translateX(-50%);
    z-index: 1000; background: ${k.primary};
    color: ${k.onPrimary}; font-size: 12px; padding: 6px 14px;
    border-radius: 20px; pointer-events: none; white-space: nowrap;
  }
</style>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
</head>
<body>
<div id="map"></div>
<div id="info" dir="${dir}">${tr('Tap to draw your bamboo area')}</div>
<div id="toolbar" dir="${dir}">
  <button class="btn btn-danger" onclick="undoLast()">↩ ${tr('Undo')}</button>
  <button class="btn btn-secondary" onclick="clearAll()">${tr('Clear')}</button>
  <button class="btn btn-primary" onclick="confirmPolygon()">✓ ${tr('Confirm')}</button>
</div>

<script>
  var T = ${T};
  // ── Map init ──────────────────────────────────────────────────
  var map = L.map('map', { zoomControl: true, attributionControl: false })
              .setView([${centerLat}, ${centerLng}], 17);

  var satellite = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    { maxZoom: 19 }
  );
  var streets = L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxZoom: 20 }
  );

  // Default to satellite
  satellite.addTo(map);

  // Layer toggle button (top-right, above zoom controls)
  var LayerToggle = L.Control.extend({
    options: { position: 'topright' },
    onAdd: function() {
      var btn = L.DomUtil.create('button');
      btn.innerHTML = '🗺 Street';
      btn.style.cssText = 'background:${k.surface};color:${k.text};border:1px solid ${k.border};min-height:36px;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:600;cursor:pointer;margin-top:4px;';
      var isSatellite = true;
      L.DomEvent.on(btn, 'click', function(e) {
        L.DomEvent.stopPropagation(e);
        if (isSatellite) {
          map.removeLayer(satellite);
          streets.addTo(map);
          btn.innerHTML = '🛰 Satellite';
        } else {
          map.removeLayer(streets);
          satellite.addTo(map);
          btn.innerHTML = '🗺 Street';
        }
        isSatellite = !isSatellite;
      });
      return btn;
    }
  });
  new LayerToggle().addTo(map);

  // ── Land boundary (green outline, semi-transparent fill) ─────
  var boundary = L.polygon(${JSON.stringify(leafletBoundary)}, {
    color: '${k.boundary}', weight: 3, fillColor: '${k.boundary}',
    fillOpacity: 0.12, dashArray: '6 4'
  }).addTo(map);

  // Fit map to boundary with some padding
  map.fitBounds(boundary.getBounds().pad(0.3));

  // ── Drawn polygon state ───────────────────────────────────────
  var points    = [];   // [[lat, lng], ...]
  var markers   = [];
  var polyline  = null;
  var polygon   = null;
  var closeLine = null;

  function redraw() {
    // Remove old layers
    if (polyline)  { map.removeLayer(polyline);  polyline  = null; }
    if (polygon)   { map.removeLayer(polygon);   polygon   = null; }
    if (closeLine) { map.removeLayer(closeLine); closeLine = null; }

    if (points.length === 0) return;

    if (points.length === 1) {
      polyline = L.polyline(points, { color: '${k.drawn}', weight: 2.5 }).addTo(map);
      return;
    }

    if (points.length >= 3) {
      // Filled polygon
      polygon = L.polygon(points, {
        color: '${k.drawn}', weight: 2.5,
        fillColor: '${k.drawn}', fillOpacity: 0.3
      }).addTo(map);
      // Closing dashed line back to first point
      closeLine = L.polyline([points[points.length - 1], points[0]], {
        color: '${k.drawn}', weight: 1.5, dashArray: '5 5'
      }).addTo(map);
    } else {
      polyline = L.polyline(points, { color: '${k.drawn}', weight: 2.5 }).addTo(map);
    }

    updateInfo();
  }

  function updateInfo() {
    var el = document.getElementById('info');
    if (points.length === 0) {
      el.textContent = T.start;
    } else if (points.length < 3) {
      el.textContent = 3 - points.length === 1 ? T.one : T.many.replace('{{n}}', 3 - points.length);
    } else {
      el.textContent = T.ready.replace('{{n}}', points.length);
    }
  }

  function addPoint(lat, lng) {
    points.push([lat, lng]);
    var marker = L.circleMarker([lat, lng], {
      radius: 6, color: '${k.drawn}', fillColor: '${k.surface}',
      fillOpacity: 1, weight: 2.5
    }).addTo(map);
    // Number label
    var icon = L.divIcon({
      html: '<div style="background:${k.drawn};color:${k.onDrawn};border-radius:50%;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:bold;margin-top:-9px;margin-left:-9px">' + points.length + '</div>',
      className: '', iconSize: [18, 18]
    });
    L.marker([lat, lng], { icon: icon, interactive: false }).addTo(map);
    markers.push(marker);
    redraw();
  }

  // Tap handler
  map.on('click', function(e) {
    addPoint(e.latlng.lat, e.latlng.lng);
  });

  function undoLast() {
    if (points.length === 0) return;
    points.pop();
    var m = markers.pop();
    if (m) map.removeLayer(m);
    // Remove numbered labels by clearing all and re-adding
    map.eachLayer(function(layer) {
      if (layer instanceof L.Marker && layer.options && !layer.options.interactive) {
        map.removeLayer(layer);
      }
    });
    // Re-add numbered labels
    points.forEach(function(pt, i) {
      var icon = L.divIcon({
        html: '<div style="background:${k.drawn};color:${k.onDrawn};border-radius:50%;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:bold;margin-top:-9px;margin-left:-9px">' + (i+1) + '</div>',
        className: '', iconSize: [18, 18]
      });
      L.marker(pt, { icon: icon, interactive: false }).addTo(map);
    });
    redraw();
  }

  function clearAll() {
    points = [];
    markers.forEach(function(m) { map.removeLayer(m); });
    markers = [];
    map.eachLayer(function(layer) {
      if (layer instanceof L.Marker) map.removeLayer(layer);
    });
    redraw();
    updateInfo();
  }

  function confirmPolygon() {
    if (points.length < 3) {
      document.getElementById('info').textContent = T.min;
      document.getElementById('info').style.background = '${k.error}';
      setTimeout(function() {
        document.getElementById('info').style.background = '${k.primary}';
        updateInfo();
      }, 2000);
      return;
    }

    // Close the polygon by repeating first point
    var closed = points.concat([points[0]]);

    // Build GeoJSON — convert [lat, lng] back to [lng, lat]
    var geojson = {
      type: 'Polygon',
      coordinates: [closed.map(function(p) { return [p[1], p[0]]; })]
    };

    // Send to React Native
    var msg = JSON.stringify({ type: 'polygon_confirmed', geojson: geojson, points: points });
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(msg);
    } else {
      window.postMessage(msg, '*');
    }
  }

  // Pre-fill existing polygon if resuming
  ${existingJs}

  updateInfo();
</script>
</body>
</html>`;
}

// ── MapBoundaryPicker component ──────────────────────────────────────────────
export default function MapBoundaryPicker({
  boundaryGeoJson,   // GeoJSON Polygon of the full land record boundary
  onConfirm,         // (geojson) => void — called when farmer confirms
  onCancel,          // () => void
  existingPolygon,   // optional [[lat,lng],...] to pre-fill
}) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const webViewRef = useRef(null);
  const [loading, setLoading] = useState(true);

  // Theme colours injected into the Leaflet page
  const k = useMemo(() => ({
    boundary: c.primary,
    drawn: c.accent,
    onDrawn: t.isDark ? c.surfaceSunken : c.inverseSurface,
    primary: c.primary,
    onPrimary: c.onPrimary,
    soft: c.primarySoft,
    onSoft: c.onPrimarySoft,
    error: c.error,
    errorSoft: c.errorSoft,
    surface: c.surface,
    border: c.border,
    text: c.text,
  }), [c, t.isDark]);

  // Memoised so the WebView never reloads on parent re-render
  const html = useMemo(() => buildMapHtml(boundaryGeoJson, existingPolygon, k), [boundaryGeoJson, existingPolygon, k]);

  const handleMessage = useCallback((event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'polygon_confirmed') onConfirm(data.geojson);
    } catch (e) {
      console.warn('MapBoundaryPicker message parse error:', e.message);
    }
  }, [onConfirm]);

  const Legend = ({ color, label, dashed }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 2, borderStyle: dashed ? 'dashed' : 'solid', borderColor: color }} />
      <Text variant="caption" color="textSecondary">{label}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, paddingHorizontal: t.space.sm, height: 56, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <IconButton icon={X} onPress={onCancel} accessibilityLabel={tr('Cancel drawing')} />
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header">{tr('Draw your bamboo area')}</Text>
          <Text variant="caption" color="textSecondary">{tr('Tap the map to add corner points')}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.lg, paddingHorizontal: t.space.lg, paddingVertical: t.space.sm, backgroundColor: c.surfaceAlt }}>
        <Legend color={c.primary} label={tr('Registered boundary')} dashed />
        <Legend color={c.accent} label={tr('Your bamboo area')} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Satellite size={14} color={c.textSecondary} />
          <Text variant="caption" color="textSecondary">{tr('Switch map style top-right')}</Text>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <WebView
          ref={webViewRef}
          style={{ flex: 1, backgroundColor: c.background }}
          originWhitelist={['*']}
          source={{ html }}
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={() => setLoading(false)}
          onMessage={handleMessage}
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          // Allow mixed content so OSM tiles load on Android
          mixedContentMode="always"
          allowsInlineMediaPlayback
        />
        {loading && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.background, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={c.primary} />
            <Text variant="small" color="textSecondary" style={{ marginTop: t.space.md }}>{tr('Loading satellite map…')}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
