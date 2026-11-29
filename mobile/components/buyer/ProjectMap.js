import React, { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Text } from '../ui';
import { useTheme } from '../../theme';
import { tr, trp } from '../../services/i18n';

export function parseBoundary(raw) {
  try {
    let g = typeof raw === 'string' ? JSON.parse(raw) : raw;
    g = g?.geometry || g;
    return Array.isArray(g?.coordinates?.[0]) ? g.coordinates[0] : null;
  } catch { return null; }
}

/** Approximate plot centre = mean of the boundary's distinct vertices ([lng, lat] → [lat, lng]). */
export function plotCentre(credit) {
  const ring = parseBoundary(credit.boundary_geojson);
  if (!ring || ring.length < 3) return null;
  const pts = ring.length > 3 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;
  const lat = pts.reduce((n, p) => n + Number(p[1]), 0) / pts.length;
  const lng = pts.reduce((n, p) => n + Number(p[0]), 0) / pts.length;
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
}

function buildHtml(points, k) {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#map{margin:0;width:100%;height:100%;background:${k.bg}}
  .pin{background:${k.primary};color:${k.onPrimary};font:600 12px -apple-system,Roboto,sans-serif;padding:5px 9px;border-radius:999px;
       white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25);border:2px solid ${k.surface};transform:translate(-50%,-50%);display:inline-block}
</style></head><body><div id="map"></div><script>
  var pts = ${JSON.stringify(points)};
  var map = L.map('map', { zoomControl: true, attributionControl: false });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);
  var group = [];
  pts.forEach(function(p){
    var icon = L.divIcon({ className: '', html: '<div class="pin">' + p.label + '</div>', iconSize: [0, 0] });
    var m = L.marker([p.lat, p.lng], { icon: icon, keyboard: true, title: p.title }).addTo(map);
    m.on('click', function(){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'open', id: p.id })); });
    group.push([p.lat, p.lng]);
  });
  if (group.length === 1) map.setView(group[0], 15);
  else if (group.length) map.fitBounds(L.latLngBounds(group).pad(0.25));
  else map.setView([33.6, 73.0], 9);
</script></body></html>`;
}

/** Map of listed projects; tapping a price pin calls onOpen(credit). */
export default function ProjectMap({ credits, onOpen, height = 440, money }) {
  const t = useTheme();
  const c = t.colors;
  const [loading, setLoading] = useState(true);

  const points = useMemo(() => credits
    .map(cr => {
      const centre = plotCentre(cr);
      return centre && { id: cr.id, lat: centre[0], lng: centre[1], label: money(cr.listed_price), title: `${cr.bamboo_species || 'Bamboo'} ${cr.record_ref}` };
    })
    .filter(Boolean), [credits, money]);
  const missing = credits.length - points.length;

  const html = useMemo(() => buildHtml(points, {
    bg: c.surfaceAlt, primary: c.primary, onPrimary: c.onPrimary, surface: c.surface,
  }), [points, c]);

  return (
    <View>
      <View style={{ height, borderRadius: t.radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}>
        <WebView
          key={html.length + points.length}
          source={{ html }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="always"
          onLoadEnd={() => setLoading(false)}
          onMessage={e => {
            try {
              const msg = JSON.parse(e.nativeEvent.data);
              if (msg.type === 'open') {
                const credit = credits.find(x => String(x.id) === String(msg.id));
                if (credit) onOpen(credit);
              }
            } catch {}
          }}
          style={{ flex: 1, backgroundColor: c.surfaceAlt }}
        />
        {loading && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceAlt }}>
            <ActivityIndicator color={c.primary} />
            <Text variant="small" color="textSecondary" style={{ marginTop: t.space.sm }}>{tr('Loading satellite map…')}</Text>
          </View>
        )}
      </View>
      <Text variant="caption" color="textSecondary" style={{ marginTop: t.space.sm }}>
        {tr('Pins mark the approximate centre of each registered plot. Tap a price to see the project.')}
        {missing > 0 ? ' ' + trp(missing, '{{count}} project has no boundary on file and is only shown in the list.', '{{count}} projects have no boundary on file and are only shown in the list.') : ''}
      </Text>
    </View>
  );
}
