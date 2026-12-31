// Reusable pieces: materials, people, houses, the old mainframe and the new computer.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE };
export const FONT = '"Arial Rounded MT Bold"';
export const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep;
export const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const spring = (t, k = 9, d = 4) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(k * t);
export const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, ...o });
export const glow = (c, i = 1.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
export function box(p, w, h, d, m, x = 0, y = 0, z = 0, r = .06) {
  const g = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), typeof m === 'string' ? mat(m) : m);
  g.position.set(x, y, z); g.castShadow = g.receiveShadow = true; p.add(g); return g;
}
export function cyl(p, r, h, m, x, y, z, flat = false, seg = 28, r2 = r) {
  const g = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), typeof m === 'string' ? mat(m) : m);
  if (flat) g.rotation.x = Math.PI / 2; g.position.set(x, y, z); g.castShadow = g.receiveShadow = true; p.add(g); return g;
}
export function screen(p, w, h, x, y, z, px = 1024, unlit = true) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), unlit ? new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .8 }));
  m.position.set(x, y, z); p.add(m);
  m.draw = f => { const g = c.getContext('2d'); g.save(); g.clearRect(0, 0, c.width, c.height); f(g, c.width, c.height); g.restore(); t.needsUpdate = true; }; return m;
}
export function text(g, s, x, y, size, color = '#fff', o = {}) {
  g.font = `${size}px ${o.font || FONT}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || size * .22; g.strokeStyle = o.stroke; g.strokeText(s, x, y); } g.fillText(s, x, y);
}
export function sign(p, lines, w, h, x, y, z, { bg = '#fff', fg = '#222', size = 150, unlit = false } = {}) {
  const s = screen(p, w, h, x, y, z, 1024, unlit);
  s.draw((g, W, H) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } lines.forEach((l, i) => text(g, l, W / 2, H * (i + 1) / (lines.length + 1), Array.isArray(size) ? size[i] : size, fg)); }); return s;
}

/* ---------- people ---------- */
export function person(p, { skin = '#f0c090', shirt = '#d9534f', pants = '#33415e', hat, hair, beard, glasses, tie, face = 'happy' } = {}, x = 0, z = 0, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .24, .9, 0); g.add(l); box(l, .42, .9, .46, pants, 0, -.45, 0, .07); return l; });
  box(g, .98, 1, .56, shirt, 0, 1.4, 0, .1);
  if (tie) box(g, .16, .6, .05, tie, 0, 1.5, .29, .02);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .67, 1.82, 0); g.add(a); box(a, .32, .72, .38, shirt, 0, -.34, 0, .08); box(a, .3, .28, .36, skin, 0, -.8, 0, .08); return a; });
  const head = new THREE.Group(); head.position.set(0, 1.94, 0); g.add(head);
  box(head, .92, .86, .84, skin, 0, .45, 0, .2);
  if (hair) { box(head, .98, .3, .92, hair, 0, .82, -.03, .12); box(head, .98, .5, .3, hair, 0, .6, -.34, .1); }
  if (beard) box(head, .8, .3, .2, beard, 0, .1, .4, .1);
  if (hat === 'hard') { cyl(head, .56, .06, '#ffc928', 0, .84, .06); const d = new THREE.Mesh(new THREE.SphereGeometry(.48, 24, 12, 0, 7, 0, Math.PI / 2), mat('#ffc928')); d.position.y = .84; d.castShadow = true; head.add(d); }
  const f = screen(head, .84, .8, 0, .45, .428, 256);
  g.setFace = k => { if (g.face === k) return; g.face = k; f.draw(c => {
    c.fillStyle = c.strokeStyle = '#1c1a1a'; c.lineWidth = 11; c.lineCap = 'round';
    const eye = (x, o) => { c.beginPath(); if (o === 'x') { c.moveTo(x - 16, 88); c.lineTo(x + 16, 112); c.moveTo(x + 16, 88); c.lineTo(x - 16, 112); c.stroke(); } else if (o === 'arc') { c.arc(x, 108, 18, Math.PI, 0); c.stroke(); } else if (o === 'half') { c.rect(x - 20, 92, 40, 9); c.fill(); c.beginPath(); c.arc(x, 101, 12, 0, Math.PI); c.fill(); } else if (o === 'big') { c.fillStyle = '#fff'; c.arc(x, 98, 27, 0, 7); c.fill(); c.lineWidth = 7; c.stroke(); c.fillStyle = '#1c1a1a'; c.beginPath(); c.arc(x, 98, 9, 0, 7); c.fill(); c.lineWidth = 11; } else { c.ellipse(x, 100, 12, 18, 0, 0, 7); c.fill(); } };
    const e = { happy: 'dot', joy: 'arc', flat: 'half', shock: 'big', sad: 'dot' }[k] || 'dot'; eye(82, e); eye(174, e); c.beginPath();
    if (k === 'happy') { c.arc(128, 148, 34, .3, Math.PI - .3); c.stroke(); }
    else if (k === 'joy') { c.arc(128, 142, 38, 0, Math.PI); c.fill(); c.fillStyle = '#e8485a'; c.beginPath(); c.ellipse(128, 168, 20, 10, 0, 0, 7); c.fill(); }
    else if (k === 'shock') { c.ellipse(128, 178, 17, 24, 0, 0, 7); c.fill(); }
    else if (k === 'sad') { c.arc(128, 200, 32, Math.PI + .4, -.4); c.stroke(); }
    else { c.moveTo(102, 172); c.lineTo(154, 172); c.stroke(); }
    if (glasses) { c.strokeStyle = '#333'; c.lineWidth = 8; c.strokeRect(46, 66, 72, 62); c.strokeRect(138, 66, 72, 62); c.beginPath(); c.moveTo(118, 92); c.lineTo(138, 92); c.stroke(); }
  }); };
  g.setFace(face); Object.assign(g, { arms, legs, head });
  g.walk = t => { legs.forEach((l, i) => l.rotation.x = Math.sin(t * 9 + i * Math.PI) * .6); arms.forEach((a, i) => a.rotation.x = Math.sin(t * 9 + (1 - i) * Math.PI) * .5); g.position.y = Math.abs(Math.sin(t * 9)) * .06; };
  return g;
}
export const ENGINEER = { skin: '#e8b78c', shirt: '#7a6a4f', pants: '#4a4438', hair: '#e9e9e9', beard: '#f2f2f2', glasses: true, face: 'flat' };
const SHIRTS = ['#e4572e', '#17bebb', '#ffc914', '#76b041', '#8f5fd1', '#ef6f9f', '#3d7dd8'], SKINS = ['#f0c090', '#c98d5e', '#8a5a3a', '#f7d3b0', '#a86f45'], HAIRS = ['#3a2a1e', '#1d1d22', '#a8642c', '#e3c063', '#6b3a2a'];
export const randomPerson = i => ({ skin: SKINS[Math.floor(rnd(i) * 5)], shirt: SHIRTS[i % 7], pants: ['#33415e', '#4a4a52', '#5c4633'][i % 3], hair: HAIRS[Math.floor(rnd(i + 50) * 5)] });

/* ---------- town ---------- */
function house(p, x, z, ry, c, roof, night, i) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  box(g, 4, 2.8, 3.6, c, 0, 1.4, 0, .05);
  const r = new THREE.Mesh(new THREE.ConeGeometry(3.25, 1.9, 4), mat(roof, { flatShading: true })); r.rotation.y = Math.PI / 4; r.position.y = 3.7; r.scale.z = .95; r.castShadow = true; g.add(r);
  box(g, .8, 1.6, .1, '#6b3f2a', 0, .8, 1.82);
  [-1.25, 1.25].forEach((q, k) => { const lit = night && rnd(i * 3 + k) > .45; box(g, .85, .85, .1, lit ? glow('#ffcf6b', 1.6) : mat(night ? '#27345c' : '#a9dcf5'), q, 1.65, 1.82, .02); });
}
function tree(p, x, z, s = 1) { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g); cyl(g, .2, 1.4, '#7a5230', 0, .7, 0, false, 8); box(g, 1.7, 1.3, 1.7, '#4f9d45', 0, 2, 0, .3); box(g, 1.1, .9, 1.1, '#5fb352', .1, 2.9, 0, .25); }
export function car(p, x, z, c) { const g = new THREE.Group(); g.position.set(x, 0, z); p.add(g); box(g, 1.5, .6, 3, c, 0, .6, 0, .15); box(g, 1.3, .55, 1.5, '#cfe8f5', 0, 1.1, -.1, .15); [[-.7, 1], [.7, 1], [-.7, -1], [.7, -1]].forEach(([a, b]) => { const w = cyl(g, .32, .22, '#1c1c20', a, .32, b); w.rotation.z = Math.PI / 2; }); box(g, .3, .15, .05, glow('#ffe9a8'), -.5, .65, 1.5); box(g, .3, .15, .05, glow('#ffe9a8'), .5, .65, 1.5); return g; }
export function capitol(p, x, z, night) {
  const g = new THREE.Group(); g.position.set(x, 0, z); p.add(g); const w = mat('#f1ead8');
  for (let i = 0; i < 4; i++) box(g, 9 - i * .6, .3, 7 - i * .6, w, 0, .15 + i * .3, .4, .02);
  box(g, 14, 3.4, 4.6, w, 0, 2.9, -.6, .05); box(g, 7, 4, 5, w, 0, 3.2, 0, .05); box(g, 7.4, .5, 5.5, w, 0, 5.4, .1, .05);
  for (let i = 0; i < 6; i++) cyl(g, .24, 3.8, w, -2.75 + i * 1.1, 3.2, 2.7, false, 14);
  cyl(g, 2.1, 1.8, w, 0, 6.5, 0); for (let i = 0; i < 12; i++) cyl(g, .12, 1.6, w, Math.cos(i * .5236) * 2.25, 6.5, Math.sin(i * .5236) * 2.25, false, 8);
  const d = new THREE.Mesh(new THREE.SphereGeometry(2.15, 32, 16, 0, 7, 0, Math.PI / 2), mat('#d9b24c', { metalness: .35, roughness: .35 })); d.position.y = 7.4; d.castShadow = true; g.add(d);
  cyl(g, .3, .9, w, 0, 9.8, 0); cyl(g, .05, 1.6, '#ddd', 0, 10.9, 0, false, 6);
  [-5.6, -4.4, 4.4, 5.6].forEach(q => box(g, .7, 1.2, .1, night ? glow('#ffcf6b', 1.4) : mat('#a9dcf5'), q, 3, 1.72, .02));
  box(g, 1.2, 2, .1, '#6b3f2a', 0, 2.4, 2.52); return g;
}
export function sky(scene, night) {
  scene.background = new THREE.Color(night ? '#131b40' : '#9fd6f7'); scene.fog = new THREE.Fog(scene.background, night ? 45 : 60, night ? 110 : 150);
  scene.add(new THREE.HemisphereLight(night ? '#7c92ff' : '#e6f5ff', night ? '#232445' : '#a8c48a', night ? 1.6 : 1.7));
  const s = new THREE.DirectionalLight(night ? '#a9bcff' : '#fff0cf', night ? 1.7 : 2.9); s.position.set(-14, 26, 16); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
  Object.assign(s.shadow.camera, { left: -30, right: 30, top: 34, bottom: -30, far: 90 }); s.shadow.bias = -.0006; s.shadow.normalBias = .04; scene.add(s, s.target); return s;
}
export function town(scene, night) {
  const sun = sky(scene, night);
  box(scene, 160, .2, 160, night ? '#2f5a3c' : '#7cc25e', 0, -.12, 0, .01); box(scene, 6, .06, 90, '#3f424d', 0, 0, 0, .01);
  [-3.7, 3.7].forEach(x => box(scene, 1.4, .12, 66, '#b9b4a8', x, .03, 8, .01));
  for (let z = -22; z < 44; z += 4) box(scene, .22, .02, 2, '#f2c33c', 0, .045, z, .005);
  const cs = ['#e07a5f', '#81b29a', '#f2cc8f', '#6d8fc9', '#c97b9f', '#efe3cf', '#8fbfc4'], rs = ['#7a3b2e', '#46536e', '#5a4a3a'];
  for (let k = 0; k < 7; k++) [-1, 1].forEach((s, j) => { const i = k * 2 + j; house(scene, s * 8.2, -14 + k * 7, -s * Math.PI / 2, cs[(i * 3) % 7], rs[i % 3], night, i); tree(scene, s * (5.3 + rnd(i) * .3), -10.6 + k * 7, .75 + rnd(i + 9) * .3);
    if (k % 2 === j) { cyl(scene, .07, 3.4, '#2a2d38', s * 4.6, 1.7, -12 + k * 7, false, 8); box(scene, .4, .25, .4, night ? glow('#ffe2a0', 3) : mat('#eee'), s * 4.6, 3.5, -12 + k * 7); } });
  for (let k = 0; k < 9; k++) { const h = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 12), mat(night ? '#254b38' : '#69b04f')); h.position.set(-62 + k * 15.5, -6 + rnd(k) * 3, -50 - rnd(k + 4) * 8); h.scale.y = .8; scene.add(h); }
  car(scene, -1.6, 6, '#c8423b'); car(scene, 1.6, 15, '#3d7dd8').rotation.y = Math.PI; car(scene, -1.6, 24, '#efefef');
  const cap = capitol(scene, 0, -25, night);
  if (night) { const m = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), new THREE.MeshBasicMaterial({ color: '#fff', fog: false })); m.position.set(8.5, 27, -64); scene.add(m);
    for (let i = 0; i < 90; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(.1 + rnd(i) * .1, 6), new THREE.MeshBasicMaterial({ color: '#dfe6ff', fog: false })); s.position.set(-50 + rnd(i + 1) * 100, 14 + rnd(i + 2) * 60, -70); scene.add(s); } }
  return { sun, cap };
}

/* ---------- the old mainframe in its basement ---------- */
export const paycheck = (p, s = 1, lines = ['PAY TO', 'STATE WORKER']) => { const c = sign(p, lines, 1.95 * s, .92 * s, 0, 0, 0, { bg: '#e8f6dc', fg: '#2d5a35', size: 120 }); c.material.side = THREE.DoubleSide; c.castShadow = true; return c; };
export function basement(scene, pileN = 26, boxLabel = '1978') {
  scene.background = new THREE.Color('#0b1024'); scene.fog = new THREE.Fog('#0b1024', 16, 34);
  box(scene, 24, .2, 24, '#4d5a78', 0, -.1, 0); box(scene, 24, 14, .3, '#3b4768', 0, 6, -4.2);
  for (let y = 0; y < 9; y++) for (let x = -6; x < 7; x++) if ((x * 7 + y * 3) % 5 === 0) box(scene, 1.5, .62, .08, '#435077', x * 1.65 + (y % 2) * .8, y * .75 + .4, -4.02);
  [-3.4, 3.6].forEach(x => cyl(scene, .16, 14, '#7d4b3a', x, 6, -3.7));
  box(scene, 2.4, 1.1, .1, glow('#20305e', .7), 0, 7.35, -4.0); const moon = new THREE.Mesh(new THREE.CircleGeometry(.3, 32), new THREE.MeshBasicMaterial({ color: '#fff' })); moon.position.set(.55, 7.45, -3.92); scene.add(moon);
  [-.4, .4].forEach(x => box(scene, .07, 1.1, .1, '#1a2035', x, 7.35, -3.88));
  scene.add(new THREE.HemisphereLight('#8fa8ff', '#2a2440', 1.15));
  const key = new THREE.SpotLight('#ffe2ad', 200, 26, .66, .55, 1.7); key.position.set(1.6, 8.6, 6.4); key.target.position.set(0, 2.2, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .03; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#6f94ff', 1.6); rim.position.set(-6, 6, -1); scene.add(rim);
  for (let i = 0; i < pileN; i++) { const b = box(scene, .95, .05, .5, i % 2 ? '#e8f6dc' : '#d5ebc6', Math.sin(i * 12.9) * 1.7, .03 + Math.floor(i / 5) * .05, 2.15 + Math.cos(i * 7.7) * .5, .02); b.rotation.y = Math.sin(i * 5.1) * .9; }
  [[-3.5, .55, 1.1, 1.1], [-3.4, 1.5, 1.0, .85], [3.6, .6, .6, 1.2]].forEach(([x, y, z, s]) => { box(scene, s, s * .9, s, '#b98a56', x, y, z); sign(scene, [boxLabel], s * .7, s * .3, x, y, z + s / 2 + .01, { bg: null, fg: '#5a3d1e', size: 260 }); });
}
// o: label, paper (two lines on the printed slip), code (lines typed on screen), sweat (number of drops)
export function mainframe(scene, HUSS = [], o = {}) {
  const mf = new THREE.Group(); scene.add(mf); const beige = mat('#d9c9a0'), dark = mat('#4a4438'), blue = mat('#2f6fb5');
  box(mf, 3.5, 5.2, 1.7, beige, 0, 2.75, 0, .14); box(mf, 3.7, .3, 1.9, dark, 0, .15, 0); box(mf, 3.54, .42, 1.74, blue, 0, 5.0, 0, .1);
  sign(mf, [o.label || 'PAYROLL'], 2.9, .34, 0, 5.0, .885, { bg: null, fg: '#fff', size: 100 });
  const reels = [-.82, .82].map(x => { box(mf, 1.5, 1.5, .1, dark, x, 3.95, .85, .1); const g = new THREE.Group(); g.position.set(x, 3.95, .95); mf.add(g); cyl(g, .62, .1, '#8a5a34', 0, 0, 0, true); cyl(g, .42, .14, '#eee6d2', 0, 0, 0, true); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; cyl(g, .12, .17, dark, Math.cos(a) * .25, Math.sin(a) * .25, 0, true, 20); } cyl(g, .07, .2, blue, 0, 0, 0, true, 16); return g; });
  box(mf, 3.0, 1.75, .12, dark, 0, 2.15, .86, .14); const face = screen(mf, 2.8, 1.58, 0, 2.15, .93);
  const leds = []; for (let i = 0; i < 10; i++) leds.push(box(mf, .17, .17, .08, glow(['#ff4d3d', '#ffc93d', '#56e06a'][i % 3]), -1.35 + i * .3, .98, .87, .04));
  box(mf, 2.2, .16, .1, '#1d1a15', 0, .62, .86);
  const arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 1.85, 3.0, .1); mf.add(g); box(g, .5, 1.3, .5, beige, s * .2, -.55, 0, .1); box(g, .52, .42, .52, blue, s * .2, -1.3, 0, .1); return g; });
  const check = paycheck(scene, 1, o.paper); const drops = [...Array(o.sweat || 0)].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), new THREE.MeshStandardMaterial({ color: '#8fdcff', emissive: '#3aa8e8', emissiveIntensity: .5, roughness: .1 })); m.scale.y = 1.4; scene.add(m); return m; });
  const pulse = t => { let p = 0; for (const h of HUSS) { const d = t - h; if (d > -.08 && d < .5) p = Math.max(p, d < 0 ? (d + .08) / .08 * .4 : d < .07 ? .4 + d / .07 * .6 : Math.pow(1 - (d - .07) / .43, 1.6)); } return p; };
  mf.update = (t, { frozen = false, code = null, look = 0 } = {}) => {
    const p = pulse(t); mf.scale.set(1 + .045 * p, 1 - .06 * p + (frozen ? 0 : .012 * Math.sin(t * 9)), 1 + .045 * p); mf.rotation.z = frozen ? 0 : .018 * Math.sin(t * 7.5) * (.4 + p);
    arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (.08 + .3 * p); a.rotation.x = -.25 - .85 * p; });
    reels.forEach((r, i) => r.rotation.z = frozen ? .4 : -(t * 5 + HUSS.reduce((s, h) => s + 1.6 * ss(t, h, h + .35), 0)) * (i ? 1.15 : 1));
    leds.forEach((l, i) => l.material.emissiveIntensity = !frozen && Math.sin(i * 91.7 + Math.floor(t * 11) * 17.3) > .1 ? 2.4 : .15);
    face.draw((g, W, H) => { g.fillStyle = '#0d2a1c'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(120,255,170,.05)'; for (let y = 0; y < H; y += 12) g.fillRect(0, y, W, 5);
      g.strokeStyle = g.fillStyle = '#7dffb0'; g.lineWidth = 26; g.lineCap = g.lineJoin = 'round'; g.shadowColor = '#4dff95'; g.shadowBlur = 24;
      if (code != null) { const L = o.code || ['IDENTIFICATION DIVISION.', 'PROGRAM-ID. PAYROLL.', 'PROCEDURE DIVISION.', '  PERFORM PAY-EVERYONE', '    UNTIL RETIRED.']; let n = Math.floor(code); g.shadowBlur = 10; L.forEach((l, i) => { const s = l.slice(0, Math.max(0, n)); n -= l.length; text(g, s, 50, 80 + i * 105, 62, '#7dffb0', { align: 'left', font: 'Menlo' }); }); return; }
      [-1, 1].forEach(s => { const x = 512 + s * 215; g.beginPath(); if (p > .25) { g.moveTo(x + s * 62, 150); g.lineTo(x - s * 45, 205); g.lineTo(x + s * 62, 260); g.stroke(); } else if (!frozen && (t % 2.3) > 2.18) { g.moveTo(x - 36, 205); g.lineTo(x + 36, 205); g.stroke(); } else { g.ellipse(x + look * 40, 205, 34, 52, 0, 0, 7); g.fill(); } });
      g.beginPath(); if (p > .05) { g.ellipse(512, 405, 82 + 34 * p, 22 + 92 * p, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#e8485a'; g.beginPath(); g.ellipse(512, 405 + 62 * p, 56 * p, 30 * p, 0, 0, 7); g.fill(); } else { g.moveTo(430, 405); g.lineTo(594, 405); g.stroke(); } });
    const i = HUSS.findLastIndex(h => t >= h); check.visible = i >= 0 && t - HUSS[i] < .62;
    if (check.visible) { const d = t - HUSS[i]; check.position.set(Math.sin(i * 2.4) * .35, .62 + 3.4 * d - 6.2 * d * d, .95 + 2.3 * d); check.rotation.set(-.35 - 1.9 * d, .3 * Math.sin(i * 3) * d * 2, (i % 2 ? 1 : -1) * d * .7); }
    drops.forEach((m, k) => { const h = HUSS[k % HUSS.length] + .04 + Math.floor(k / 6) * .12, d = t - h, s = k % 2 ? 1 : -1; m.visible = d > 0 && d < .6; if (m.visible) m.position.set(s * (1.6 + (1.4 + rnd(k)) * d), 4.6 + 2.3 * d - 5.5 * d * d + rnd(k + 5) * .5, 1.1); }); return p;
  }; return mf;
}

/* ---------- the shiny replacement ---------- */
export function newComputer(p) {
  const g = new THREE.Group(); p.add(g); const wh = mat('#f4f7fb', { roughness: .2 }), sl = mat('#c3cfdd', { roughness: .3 });
  const parts = [box(g, 6, .5, 3, sl, 0, .25, 0), box(g, 1.5, 6.4, 2.4, wh, -2.1, 3.7, 0, .2), box(g, 1.5, 6.4, 2.4, wh, 2.1, 3.7, 0, .2), box(g, 2.8, 6.4, 2.0, wh, 0, 3.7, 0, .15), box(g, 5.7, .6, 2.6, sl, 0, 7.2, 0, .2)];
  const strips = [-2.1, 2.1].map(x => box(g, .22, 5.4, .08, glow('#35c8ff', 1.8), x, 3.7, 1.2, .04));
  box(g, 2.6, 2.6, .12, '#18202e', 0, 4.7, 1.0, .1); const scr = screen(g, 2.4, 2.4, 0, 4.7, 1.08); sign(g, ['NEW!'], 1.8, .6, 0, 2.5, 1.02, { bg: '#ff5a4d', fg: '#fff', size: 260 });
  g.parts = parts; g.strips = strips; g.scr = scr; return g;
}
export function bill(p, s = 1) { const b = sign(p, ['$'], 1.1 * s, .5 * s, 0, 0, 0, { bg: '#8fd08a', fg: '#2c6b35', size: 380 }); b.material.side = THREE.DoubleSide; b.castShadow = true; return b; }
