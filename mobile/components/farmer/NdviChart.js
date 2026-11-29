import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Text, StatusBadge } from '../ui';
import { useTheme } from '../../theme';
import { date as fmtDate } from '../../services/format';
import { k, tr } from '../../services/i18n';

// Same thresholds the server's verification uses (services/verification.js):
// < 0.40 is flagged as low vegetation, < 0.55 is a borderline warning.
export const NDVI_LOW = 0.4;
export const NDVI_HEALTHY = 0.55;

export function ndviHealth(v) {
  if (v == null || !Number.isFinite(Number(v))) return null;
  const n = Number(v);
  if (n >= NDVI_HEALTHY) return { key: 'healthy', label: tr('Healthy'), tone: 'success', status: 'verified' };
  if (n >= NDVI_LOW) return { key: 'borderline', label: tr('Borderline'), tone: 'warning', status: 'pending' };
  return { key: 'low', label: tr('Low vegetation'), tone: 'error', status: 'flagged' };
}

const SOURCE_LABEL = {
  history: k('Satellite history'),
  submission: k('Check when you registered'),
  recheck: k('Admin re-check'),
};
export function readingSource(r) {
  if (r.source === 'submission' && r.provider === 'simulated_fallback') return tr('Estimate (satellite service was offline)');
  if (r.source === 'submission' && r.provider === 'earth_engine_sentinel2') return tr('Sentinel-2 satellite, when you registered');
  return tr(SOURCE_LABEL[r.source] || 'Reading');
}

const PAD = { top: 14, right: 16, bottom: 26, left: 34 };
const TICKS = [0, 0.25, 0.5, 0.75, 1];

/** A 0..1 scale with the three health bands, used when there is only one reading. */
function SingleReading({ reading }) {
  const t = useTheme();
  const c = t.colors;
  const h = ndviHealth(reading.ndvi);
  const pct = Math.max(0, Math.min(1, reading.ndvi));
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space.md }}>
        <Text variant="h1">{reading.ndvi.toFixed(2)}</Text>
        <View style={{ paddingBottom: 6 }}><StatusBadge status={h.status} label={h.label} size="sm" /></View>
      </View>
      <Text variant="caption" color="textSecondary">{readingSource(reading)} · {fmtDate(reading.date)}</Text>
      <View style={{ marginTop: t.space.lg }}>
        <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 }}>
          <View style={{ flex: NDVI_LOW, backgroundColor: c.errorSoft }} />
          <View style={{ flex: NDVI_HEALTHY - NDVI_LOW, backgroundColor: c.warningSoft }} />
          <View style={{ flex: 1 - NDVI_HEALTHY, backgroundColor: c.successSoft }} />
        </View>
        <View style={{ position: 'absolute', left: `${pct * 100}%`, top: -4, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: c[h.tone], borderWidth: 3, borderColor: c.surface }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text variant="caption" color="textTertiary">{tr('0 · bare ground')}</Text>
          <Text variant="caption" color="textTertiary">{tr('1 · dense green')}</Text>
        </View>
      </View>
      <Text variant="small" color="textSecondary" style={{ marginTop: t.space.md }}>
        {tr('This is the only reading so far. The chart fills in as more satellite checks are made.')}
      </Text>
    </View>
  );
}

/**
 * Plant health (NDVI) over time. Only real readings are plotted — nothing is
 * interpolated or invented. One reading → a single-value scale instead of a chart.
 */
export default function NdviChart({ readings = [] }) {
  const t = useTheme();
  const c = t.colors;
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState(null);
  const height = 190;

  const pts = useMemo(() => readings
    .map(r => ({ ...r, ndvi: Number(r.ndvi), ts: new Date(r.date).getTime() }))
    .filter(r => Number.isFinite(r.ndvi) && Number.isFinite(r.ts))
    .sort((a, b) => a.ts - b.ts), [readings]);

  if (!pts.length) {
    return <Text variant="small" color="textSecondary">{tr('No plant-health readings are on file for this plot yet.')}</Text>;
  }
  if (pts.length === 1) return <SingleReading reading={pts[0]} />;

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const t0 = pts[0].ts;
  const t1 = pts[pts.length - 1].ts;
  const x = ts => PAD.left + (t1 === t0 ? plotW / 2 : ((ts - t0) / (t1 - t0)) * plotW);
  const y = v => PAD.top + (1 - Math.max(0, Math.min(1, v))) * plotH;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.ts).toFixed(1)} ${y(p.ndvi).toFixed(1)}`).join(' ');

  const latest = pts[pts.length - 1];
  const first = pts[0];
  const change = latest.ndvi - first.ndvi;
  const active = sel != null ? pts[sel] : null;

  const pick = locationX => {
    let best = 0;
    pts.forEach((p, i) => { if (Math.abs(x(p.ts) - locationX) < Math.abs(x(pts[best].ts) - locationX)) best = i; });
    setSel(prev => (prev === best ? null : best));
  };

  const summary = tr('Plant health from {{from}} to {{to}}: {{a}} to {{b}}, {{n}} readings.', { from: fmtDate(first.date), to: fmtDate(latest.date), a: first.ndvi.toFixed(2), b: latest.ndvi.toFixed(2), n: pts.length });
  const latestHealth = ndviHealth(latest.ndvi);

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space.md }}>
        <Text variant="h1">{latest.ndvi.toFixed(2)}</Text>
        <View style={{ paddingBottom: 6, flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
          <StatusBadge status={latestHealth.status} label={latestHealth.label} size="sm" />
          <Text variant="caption" color="textSecondary">
            {change === 0 ? tr('No change') : tr('{{change}} since {{date}}', { change: `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(2)}`, date: fmtDate(first.date, { month: 'short', year: 'numeric' }) })}
          </Text>
        </View>
      </View>

      {/* Tooltip row — fixed height so the chart never jumps */}
      <View style={{ height: 40, justifyContent: 'center' }}>
        {active ? (
          <Text variant="small">
            <Text variant="bodyStrong">{active.ndvi.toFixed(2)}</Text>
            <Text variant="small" color="textSecondary">{`  ${fmtDate(active.date)} · ${readingSource(active)}`}</Text>
          </Text>
        ) : (
          <Text variant="caption" color="textTertiary">{tr('Tap the chart to see each reading.')}</Text>
        )}
      </View>

      <Pressable
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
        onPress={e => pick(e.nativeEvent.locationX)}
        accessibilityRole="image"
        accessibilityLabel={summary}
        style={{ height }}
      >
        {width > 0 && (
          <Svg width={width} height={height}>
            {/* Healthy band (recessive) */}
            <Rect x={PAD.left} y={y(1)} width={plotW} height={y(NDVI_HEALTHY) - y(1)} fill={c.successSoft} opacity={0.6} />
            {TICKS.map(v => (
              <React.Fragment key={v}>
                <Line x1={PAD.left} x2={PAD.left + plotW} y1={y(v)} y2={y(v)} stroke={c.border} strokeWidth={1} />
                <SvgText x={PAD.left - 8} y={y(v) + 4} fontSize={10} fill={c.textTertiary} textAnchor="end">{String(v)}</SvgText>
              </React.Fragment>
            ))}
            <Line x1={PAD.left} x2={PAD.left + plotW} y1={y(NDVI_HEALTHY)} y2={y(NDVI_HEALTHY)} stroke={c.success} strokeWidth={1} strokeDasharray="4 4" />
            <SvgText x={PAD.left + plotW} y={y(NDVI_HEALTHY) - 5} fontSize={10} fill={c.textSecondary} textAnchor="end">{tr('Healthy bamboo')}</SvgText>

            {active && <Line x1={x(active.ts)} x2={x(active.ts)} y1={PAD.top} y2={PAD.top + plotH} stroke={c.borderStrong} strokeWidth={1} />}

            <Path d={line} stroke={c.primary} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {pts.map((p, i) => (
              <Circle
                key={i}
                cx={x(p.ts)} cy={y(p.ndvi)}
                r={sel === i ? 6 : 4.5}
                fill={c.primary} stroke={c.surface} strokeWidth={2}
              />
            ))}

            <SvgText x={PAD.left} y={height - 6} fontSize={10} fill={c.textTertiary} textAnchor="start">{fmtDate(first.date, { month: 'short', year: 'numeric' })}</SvgText>
            <SvgText x={PAD.left + plotW} y={height - 6} fontSize={10} fill={c.textTertiary} textAnchor="end">{fmtDate(latest.date, { month: 'short', year: 'numeric' })}</SvgText>
          </Svg>
        )}
      </Pressable>

      {/* Table view: every reading, readable without the chart */}
      <View style={{ marginTop: t.space.md }}>
        {pts.slice().reverse().map((p, i) => {
          const h = ndviHealth(p.ndvi);
          return (
            <View
              key={i}
              accessible
              accessibilityLabel={`${fmtDate(p.date)}: ${p.ndvi.toFixed(2)}, ${h.label}. ${readingSource(p)}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingVertical: t.space.sm, borderTopWidth: 1, borderTopColor: c.border }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="small">{fmtDate(p.date)}</Text>
                <Text variant="caption" color="textSecondary">{readingSource(p)}</Text>
              </View>
              <Text variant="bodyStrong">{p.ndvi.toFixed(2)}</Text>
              <StatusBadge status={h.status} label={h.label} size="sm" />
            </View>
          );
        })}
      </View>
    </View>
  );
}
