import React, { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Text } from '../ui';
import { parseBoundary } from '../buyer/ProjectMap';
import { useTheme } from '../../theme';

import { tr } from '../../services/i18n';
function buildHtml(latLngs, k) {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#map{margin:0;width:100%;height:100%;background:${k.bg}}</style>
</head><body><div id="map"></div><script>
  var ring = ${JSON.stringify(latLngs)};
  var map = L.map('map', { zoomControl: true, attributionControl: false });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);
  var poly = L.polygon(ring, { color: '${k.stroke}', weight: 3, fillColor: '${k.stroke}', fillOpacity: 0.22 }).addTo(map);
  map.fitBounds(poly.getBounds().pad(0.35));
</script></body></html>`;
}

/** Read-only satellite map of a plot's registered boundary. Renders nothing without a boundary. */
export default function PlotBoundaryMap({ boundary, height = 220 }) {
  const t = useTheme();
  const c = t.colors;
  const [loading, setLoading] = useState(true);

  const ring = useMemo(() => {
    const coords = parseBoundary(boundary);
    if (!coords || coords.length < 3) return null;
    const pts = coords.map(p => [Number(p[1]), Number(p[0])]).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    return pts.length >= 3 ? pts : null;
  }, [boundary]);

  // Accent reads well on satellite imagery in both themes; primary is too dark in light mode.
  const html = useMemo(() => (ring ? buildHtml(ring, { bg: c.surfaceAlt, stroke: c.accent }) : null), [ring, c.surfaceAlt, c.accent]);
  if (!html) return null;

  return (
    <View
      accessible
      accessibilityLabel={tr('Satellite map showing your registered plot boundary')}
      style={{ height, borderRadius: t.radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}
    >
      <WebView
        source={{ html }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        onLoadEnd={() => setLoading(false)}
        style={{ flex: 1, backgroundColor: c.surfaceAlt }}
        nestedScrollEnabled
      />
      {loading && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceAlt }}>
          <ActivityIndicator color={c.primary} />
          <Text variant="small" color="textSecondary" style={{ marginTop: t.space.sm }}>{tr('Loading satellite map…')}</Text>
        </View>
      )}
    </View>
  );
}
