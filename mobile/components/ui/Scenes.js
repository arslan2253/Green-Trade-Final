import React from 'react';
import Svg, { Circle, G, Line, Path, Rect, Ellipse } from 'react-native-svg';
import { useTheme } from '../../theme';

/**
 * Small bamboo-themed illustrations for empty and error states.
 * Drawn from theme colours (incl. the `art` palette) so they follow dark mode.
 * kinds: grove | sprout | field | search | messages | calm | coins | market | docs | wilted
 */

function Stalk({ x, base = 100, h, a, leaves = true }) {
  const top = base - h;
  const nodes = [];
  for (let y = base - 14; y > top + 6; y -= 14) nodes.push(y);
  return (
    <G>
      <Line x1={x} y1={base} x2={x} y2={top} stroke={a.bambooStem} strokeWidth={4} strokeLinecap="round" />
      {nodes.map(y => <Line key={y} x1={x - 3} y1={y} x2={x + 3} y2={y} stroke={a.node} strokeWidth={1.6} />)}
      {leaves && (
        <>
          <Path d={`M${x} ${top + 8}q-10 -7 -18 -3q9 5 18 3z`} fill={a.leafA} />
          <Path d={`M${x} ${top + 16}q10 -7 18 -3q-9 5 -18 3z`} fill={a.leafB} />
          <Path d={`M${x} ${top + 2}q-4 -8 -2 -12q4 5 2 12z`} fill={a.leafB} />
        </>
      )}
    </G>
  );
}

function Sprout({ x, base, size = 1, a, droop = false }) {
  const s = size;
  if (droop) {
    return (
      <G>
        <Path d={`M${x} ${base}q0 -${22 * s} ${10 * s} -${28 * s}q8 -4 ${9 * s} ${5 * s}`} stroke={a.bambooStem} strokeWidth={3.5} fill="none" strokeLinecap="round" />
        <Path d={`M${x + 19 * s} ${base - 23 * s}q6 6 2 ${16 * s}q-7 -6 -2 -${16 * s}z`} fill={a.leafA} opacity={0.75} />
        <Path d={`M${x + 1} ${base - 12 * s}q-12 2 -16 ${10 * s}q11 0 16 -${10 * s}z`} fill={a.leafB} opacity={0.75} />
      </G>
    );
  }
  return (
    <G>
      <Line x1={x} y1={base} x2={x} y2={base - 26 * s} stroke={a.bambooStem} strokeWidth={3.5} strokeLinecap="round" />
      <Path d={`M${x} ${base - 14 * s}c-6 0 -14 -4 -15 -14c8 0 15 5 15 14z`} fill={a.leafA} />
      <Path d={`M${x} ${base - 22 * s}c5 0 12 -4 13 -12c-7 0 -13 4 -13 12z`} fill={a.leafB} />
    </G>
  );
}

export default function Scene({ kind = 'grove', size = 160 }) {
  const t = useTheme();
  const c = t.colors;
  const a = c.art;
  const backdrop = kind === 'wilted' ? c.errorSoft : c.primarySoft;
  const ground = <Path d="M18 104Q80 86 142 104Z" fill={a.hillMid} />;

  let fg = null;
  switch (kind) {
    case 'sprout':
      fg = (
        <>
          {ground}
          <Sprout x={80} base={98} size={1.5} a={a} />
          <Ellipse cx={56} cy={100} rx={4} ry={2.5} fill={c.borderStrong} />
          <Ellipse cx={104} cy={99} rx={3} ry={2} fill={c.borderStrong} />
        </>
      );
      break;
    case 'field':
      fg = (
        <>
          {ground}
          <Path d="M46 96L100 88L118 99L62 106Z" fill={a.leafB} opacity={0.45} stroke={c.primary} strokeWidth={1.5} strokeDasharray="4 3" />
          <Stalk x={128} base={100} h={44} a={a} />
          <Path d="M82 80C72 68 70 62 70 57a12 12 0 0 1 24 0c0 5-2 11-12 23z" fill={c.primary} />
          <Circle cx={82} cy={57} r={4.5} fill={c.surface} />
        </>
      );
      break;
    case 'search':
      fg = (
        <>
          {ground}
          <Stalk x={62} base={100} h={60} a={a} />
          <Circle cx={96} cy={56} r={17} fill={c.surface} opacity={0.7} stroke={c.primary} strokeWidth={5} />
          <Line x1={108} y1={68} x2={122} y2={82} stroke={c.primary} strokeWidth={7} strokeLinecap="round" />
        </>
      );
      break;
    case 'messages':
      fg = (
        <>
          {ground}
          <Stalk x={52} base={100} h={66} a={a} />
          <Rect x={70} y={26} width={58} height={32} rx={11} fill={c.surface} stroke={c.borderStrong} strokeWidth={1.5} />
          <Path d="M80 57l-4 9 11-9z" fill={c.surface} stroke={c.borderStrong} strokeWidth={1.5} strokeLinejoin="round" />
          {[88, 99, 110].map(cx => <Circle key={cx} cx={cx} cy={42} r={3} fill={c.primary} />)}
          <Rect x={84} y={66} width={44} height={24} rx={9} fill={c.primary} />
          <Path d="M118 89l5 8-12-8z" fill={c.primary} />
          <Line x1={92} y1={75} x2={118} y2={75} stroke={c.onPrimary} strokeWidth={2.5} strokeLinecap="round" />
          <Line x1={92} y1={82} x2={108} y2={82} stroke={c.onPrimary} strokeWidth={2.5} strokeLinecap="round" />
        </>
      );
      break;
    case 'calm':
      fg = (
        <>
          {ground}
          <Stalk x={68} base={100} h={56} a={a} />
          <Stalk x={88} base={100} h={72} a={a} />
          <Circle cx={116} cy={40} r={15} fill={c.success} />
          <Path d="M109 40l5 5 9-10" stroke={c.surface} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
      break;
    case 'coins':
      fg = (
        <>
          {ground}
          {[0, 1, 2].map(i => (
            <G key={i}>
              <Rect x={58} y={84 - i * 10} width={44} height={11} rx={5.5} fill={c.accent} />
              <Line x1={64} y1={89.5 - i * 10} x2={96} y2={89.5 - i * 10} stroke={c.accentSoft} strokeWidth={1.5} opacity={0.8} />
            </G>
          ))}
          <Sprout x={80} base={64} size={1.3} a={a} />
        </>
      );
      break;
    case 'market':
      fg = (
        <>
          {ground}
          {[[66, -10], [80, 0], [94, 9]].map(([x, lean]) => (
            <G key={x} transform={`rotate(${lean} ${x} 80)`}>
              <Stalk x={x} base={80} h={50} a={a} />
            </G>
          ))}
          <Rect x={50} y={74} width={60} height={26} rx={5} fill={c.accentSoft} stroke={c.accent} strokeWidth={2} />
          <Line x1={50} y1={87} x2={110} y2={87} stroke={c.accent} strokeWidth={1.5} />
          <Line x1={70} y1={74} x2={70} y2={100} stroke={c.accent} strokeWidth={1.5} />
          <Line x1={90} y1={74} x2={90} y2={100} stroke={c.accent} strokeWidth={1.5} />
        </>
      );
      break;
    case 'docs':
      fg = (
        <>
          {ground}
          <Stalk x={128} base={100} h={50} a={a} />
          <Rect x={54} y={24} width={50} height={66} rx={7} fill={c.surface} stroke={c.borderStrong} strokeWidth={1.5} />
          {[38, 48, 58, 68].map((y, i) => <Line key={y} x1={63} y1={y} x2={i === 3 ? 82 : 95} y2={y} stroke={c.border} strokeWidth={3} strokeLinecap="round" />)}
          <Circle cx={100} cy={82} r={14} fill={c.primary} />
          <Path d="M94 88c0-8 5-12 12-12c0 7-4 12-12 12zm0 0l5-5" stroke={c.onPrimary} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
      break;
    case 'wilted':
      fg = (
        <>
          <Path d="M18 104Q80 86 142 104Z" fill={c.borderStrong} />
          <Sprout x={76} base={99} size={1.4} a={a} droop />
          <Path d="M92 44a10 10 0 0 1 19-4a8 8 0 0 1 3 15h-24a6 6 0 0 1 2-11z" fill={c.surface} stroke={c.borderStrong} strokeWidth={1.5} />
          <Line x1={92} y1={34} x2={118} y2={60} stroke={c.error} strokeWidth={3} strokeLinecap="round" />
        </>
      );
      break;
    default: // grove
      fg = (
        <>
          <Circle cx={118} cy={32} r={9} fill={c.accent} opacity={0.85} />
          {ground}
          <Stalk x={62} base={100} h={58} a={a} />
          <Stalk x={80} base={100} h={76} a={a} />
          <Stalk x={98} base={100} h={48} a={a} />
        </>
      );
  }

  return (
    <Svg width={size} height={size * 0.75} viewBox="0 0 160 120" accessible={false}>
      <Circle cx={80} cy={60} r={52} fill={backdrop} />
      {fg}
    </Svg>
  );
}
