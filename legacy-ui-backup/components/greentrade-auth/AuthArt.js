import React from 'react';
import Svg, { Path, Circle, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { BRAND_PATH } from '../../assets/auth/brand';
const h = React.createElement;
const p = (d, props = {}) => h(Path, { d, ...props });

export function BrandMark({ size = 70 }) {
  return h(Svg, { width: size, height: size, viewBox: '0 0 244 240', accessible: false }, p(BRAND_PATH, { fill: '#245a28' }));
}
export function Sprout({ size = 16, color = '#557448' }) {
  return h(Svg, { width: size, height: size, viewBox: '0 0 24 24', accessible: false },
    p('M11 22Q11 11 20 3M11 16Q3 14 3 7Q12 6 12 14M13 12Q11 3 22 1Q23 10 13 12', { fill: color }),
    p('M5 9L11 16M15 9L20 4', { stroke: '#f5f0e7', strokeWidth: 0.6, fill: 'none' }));
}
const ICONS = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-2a8 6 0 0 1 16 0v2Z',
  email: 'M3 5h18v14H3ZM3 6l9 7 9-7',
  lock: 'M5 10h14v11H5ZM8 10V6a4 4 0 0 1 8 0v4M12 14v3',
  eye: 'M2 12Q12 1 22 12Q12 23 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  eyeOff: 'M2 2l20 20M9 5Q17 4 22 12l-3 3M6 6l-4 6Q10 21 18 17M10 10l4 4',
  arrow: 'M3 12h17M14 5l7 7-7 7',
  back: 'M21 12H4M10 5l-7 7 7 7',
  check: 'M5 12l5 5L20 6',
  buyer: 'M2 22h20M4 22V9h6v13M10 22V2h9v20M6 12h1M6 16h1M13 6h1M16 6h1M13 10h1M16 10h1M13 14h1M16 14h1M13 18h1M16 18h1',
  farmer: 'M3 8h18M5 8l2-5h10l2 5M8 9v4a4 4 0 0 0 8 0V9M5 22v-5l4-2 3 3 3-3 4 2v5M8 18v4M16 18v4M3 14l2-2M20 12l2 2',
};
export function Icon({ name, size = 18, color = '#6d8966' }) {
  return h(Svg, { width: size, height: size, viewBox: '0 0 24 24', accessible: false },
    p(ICONS[name] || ICONS.user, { fill: 'none', stroke: color, strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }));
}
export function GoogleMark({ size = 19 }) {
  return h(Svg, { width: size, height: size, viewBox: '0 0 24 24', accessible: false },
    p('M21.8 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.4c2-1.8 2.9-4.4 2.9-7.6', { fill: '#4285f4' }),
    p('M12 22c2.7 0 5-1 6.9-2.5l-3.4-2.6c-1 .7-2.2 1.1-3.5 1.1-2.6 0-4.8-1.8-5.6-4.1H3v2.7A10 10 0 0 0 12 22', { fill: '#34a853' }),
    p('M6.4 13.9a6 6 0 0 1 0-3.8V7.4H3a10 10 0 0 0 0 9.2Z', { fill: '#fbbc05' }),
    p('M12 6c1.5 0 2.8.5 3.9 1.5l3-3A10 10 0 0 0 3 7.4l3.4 2.7A6 6 0 0 1 12 6', { fill: '#ea4335' }));
}
function leaf(x, y, rotate, scale = 1, embossed = false, key) {
  return h(G, { key, transform: `translate(${x} ${y}) rotate(${rotate}) scale(${scale})` },
    p('M0 0C-18-6-22-24-19-40C-3-34 9-18 0 0Z', { fill: embossed ? '#f5f1e8' : 'url(#leaf)', stroke: embossed ? '#d8cfba' : '#5b733c', strokeWidth: 0.5 }),
    p('M0 0Q-11-18-19-39', { fill: 'none', stroke: embossed ? '#fffdf8' : '#adc17d', strokeWidth: 0.8 }));
}
/** Only decoration. All form content is rendered by React Native. */
export function BotanicalBackground({ login = false }) {
  const nodes = [];
  for (let i = 0; i < 9; i++) nodes.push(p(`M${-32+i*5} 0Q${95+i*5} 35 ${20+i*5} 124T${-45+i*5} 255`, { key: `line${i}`, stroke: '#d8cdb2', strokeWidth: 0.45, opacity: 0.28, fill: 'none' }));
  for (let i = 0; i < 9; i++) nodes.push(h(Circle, { key: `dot${i}`, cx: 347 + i%3*8, cy: 19 + Math.floor(i/3)*8, r: 1, fill: '#7c9669' }));
  nodes.push(p('M0 270C90 185 71 86 168 58S259 100 322 104Q357 104 361 135', { key: 'contour', stroke: '#d2c5a9', strokeWidth: 1, fill: 'none' }));
  nodes.push(p('M3 283Q30 207 44 127', { key: 'embossStem', stroke: '#d8cfba', strokeWidth: 1.6, fill: 'none' }));
  [[20,230,-60],[26,212,30],[31,192,-48],[36,168,45],[40,145,-25],[45,128,40]].forEach((a,i)=>nodes.push(leaf(...a,0.55,true,`e${i}`)));
  nodes.push(p('M391 289Q349 225 383 114Q394 84 365 69', { key:'stem',stroke:'#738650',strokeWidth:1.6,fill:'none' }));
  [[380,115,-4],[382,149,-55],[375,182,61],[371,211,-58],[376,241,59]].forEach((a,i)=>nodes.push(leaf(...a,0.85,false,`l${i}`)));
  if(login)nodes.push(p('M210 0C228 22 201 48 223 66S360 71 369 124M0 294L32 305', {key:'loginContour',stroke:'#839071',strokeWidth:1,fill:'none'}));
  return h(Svg, { width:'100%',height:'100%',viewBox:'0 0 390 844',preserveAspectRatio:'none',style:{position:'absolute',top:0,left:0},pointerEvents:'none',accessible:false },
    h(Defs,null,h(LinearGradient,{id:'leaf',x1:'0%',y1:'0%',x2:'100%',y2:'100%'},h(Stop,{offset:'0%',stopColor:'#b6c471'}),h(Stop,{offset:'48%',stopColor:'#607d32'}),h(Stop,{offset:'100%',stopColor:'#264a21'}))),nodes);
}
export function PaperLayers({ login = false }) {
  return h(Svg,{width:'100%',height:'100%',viewBox:'0 0 390 844',preserveAspectRatio:'none',style:{position:'absolute',top:0,left:0},pointerEvents:'none',accessible:false},
    h(Defs,null,h(LinearGradient,{id:'paperGreen',x1:'0%',y1:'0%',x2:'100%',y2:'100%'},h(Stop,{offset:'0%',stopColor:'#68805b'}),h(Stop,{offset:'100%',stopColor:'#183e1f'}))),
    p(login?'M49 173Q51 145 78 149L357 284Q379 290 374 323L358 819Q357 841 325 836L39 793Q13 790 21 759Z':'M67 204L355 225Q376 232 369 275L357 820Q355 844 325 837L35 790Q5 786 10 758Z',{fill:'url(#paperGreen)'}),
    !login && p('M49 198H322Q362 198 362 238V760Q362 798 325 816L63 793Q29 789 29 754V236Q29 198 49 198Z',{fill:'#f5f0e8',stroke:'#fffcf5',strokeWidth:1.5}),
    login && p('M85 129H324Q358 129 358 161V752Q358 776 332 798Q323 806 298 806L65 791Q30 788 30 755V310Q29 289 46 269Q75 234 72 161Q72 129 85 129Z',{fill:'#f5f0e8',stroke:'#fffcf5',strokeWidth:1.5}));
}
