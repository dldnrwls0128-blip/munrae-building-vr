// 2F–9F 객실 복도 (CAD 복도 윤곽 → 모듈형 패널·도어·카펫·천장) — 층 간 지오메트리 공유, 가벼운 캔버스 텍스처
import * as THREE from 'three';

const H_CEIL = 2.6, H_PL = 0.10, D_PANEL = 0.03, D_PLINTH = 0.008, W_DOOR = 1.10;

// ---------- textures (small canvases)
function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4;
  if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; else if (opts.repeatU) t.wrapS = THREE.RepeatWrapping;
  return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function makeTextures() {
  const panel = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#a08e7d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,245,235' : '60,45,35'},${0.02 + rnd() * 0.035})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 3); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0.03)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(25,18,12,0.85)'; g.fillRect(0, 0, 4, h);            // 패널 사이 얇은 그림자 틈(약 7mm / 0.9m)
    g.fillStyle = 'rgba(255,240,225,0.10)'; g.fillRect(4, 0, 3, h);
    g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(w - 6, 0, 6, h);
  }, { repeatU: true });
  const carpet = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9a8b79'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 120 + rnd() * 70 | 0; g.fillStyle = `rgba(${v},${v - 10},${v - 24},${0.10 + rnd() * 0.2})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 2.5); }
  }, { repeat: true });
  const oak = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#cfae82'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) { const x = rnd() * w, a = 0.05 + rnd() * 0.13, dk = rnd() > .45; g.strokeStyle = dk ? `rgba(120,85,50,${a})` : `rgba(240,215,175,${a})`; g.lineWidth = 0.6 + rnd() * 1.8; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (rnd() - .5) * 6, h * .3, x + (rnd() - .5) * 6, h * .7, x + (rnd() - .5) * 4, h); g.stroke(); }
  }, { repeat: false });
  const glow = canvasTex(4, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, '#a0a0a0'); gr.addColorStop(0.55, '#262626'); gr.addColorStop(1, '#000000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { linear: true });
  const atlas = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#2c2723'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let f = 2; f <= 9; f++) for (let n = 1; n <= 8; n++) { const i = (f - 2) * 8 + (n - 1), cx = (i % 8) * 128 + 64, cy = Math.floor(i / 8) * 64 + 32; g.fillStyle = '#e8d9bd'; g.font = '600 38px "Helvetica Neue",Arial,sans-serif'; g.fillText(String(f * 100 + n), cx, cy + 2); }
  });
  const stone = canvasTex(512, 512, (g, w, h) => {
    const tones = ['#e6dfd2', '#e1d9cb', '#e8e1d5', '#dfd7c9'];
    for (let i = 0; i < 4; i++) { g.fillStyle = tones[i]; g.fillRect((i % 2) * 256, (i >> 1) * 256, 256, 256); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,252,244' : '120,105,85'},${0.03 + rnd() * 0.05})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
    g.lineWidth = 1; for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(150,132,105,${0.05 + rnd() * 0.08})`; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - .3) * 70; y += (rnd() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(130,115,92,0.55)'; for (const p of [0, 256]) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); }    // 얇은 격자 줄눈 (2×2 패널)
    g.fillStyle = 'rgba(255,250,238,0.45)'; for (const p of [2, 258]) { g.fillRect(p, 0, 1, h); g.fillRect(0, p, w, 1); }
  }, { repeat: true });
  const bronzeS = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#9b8663'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x++) { g.fillStyle = `rgba(${rnd() > .5 ? '240,222,188' : '70,52,30'},${rnd() * 0.07})`; g.fillRect(x, 0, 1, h); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,240,210,0.14)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.30)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: true });
  const call = canvasTex(64, 192, (g, w, h) => {
    g.fillStyle = '#3d3125'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(190,160,115,0.5)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    for (const [cy, up] of [[64, true], [128, false]]) { const r = 16; const gr = g.createRadialGradient(32, cy, 2, 32, cy, r); gr.addColorStop(0, '#fff1cf'); gr.addColorStop(1, '#d6a45c'); g.fillStyle = gr; g.beginPath(); g.arc(32, cy, r, 0, 7); g.fill(); g.strokeStyle = '#6b4b25'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#5a3f1f'; g.beginPath(); if (up) { g.moveTo(24, cy + 5); g.lineTo(32, cy - 6); g.lineTo(40, cy + 5); } else { g.moveTo(24, cy - 5); g.lineTo(32, cy + 6); g.lineTo(40, cy - 5); } g.fill(); }
  });
  return { panel, carpet, oak, glow, atlas, stone, bronzeS, call };
}

// ---------- geometry builder (material-key buckets)
class GB {
  constructor() { this.k = {}; }
  b(key) { return this.k[key] || (this.k[key] = { pos: [], nor: [], uv: [], idx: [] }); }
  quad(key, p, facing, uvs) {
    const b = this.b(key); const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[3], p[0]));
    let o = [0, 1, 2, 3]; if (n.dot(facing) < 0) { o = [0, 3, 2, 1]; n.negate(); } n.normalize();
    const base = b.pos.length / 3;
    for (const i of o) { b.pos.push(p[i].x, p[i].y, p[i].z); b.nor.push(n.x, n.y, n.z); b.uv.push(uvs[i][0], uvs[i][1]); }
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  tri(key, a, c, d, facing, uvf) {   // triangulated polygon helper (a,c,d three vectors)
    const b = this.b(key); const n = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
    let v = [a, c, d]; if (n.dot(facing) < 0) { v = [a, d, c]; n.negate(); } n.normalize();
    const base = b.pos.length / 3;
    for (const p of v) { b.pos.push(p.x, p.y, p.z); b.nor.push(n.x, n.y, n.z); const uv = uvf(p); b.uv.push(uv[0], uv[1]); }
    b.idx.push(base, base + 1, base + 2);
  }
  geoms() {
    const out = {};
    for (const [k, b] of Object.entries(this.k)) {
      if (!b.pos.length) continue; const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setIndex(b.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1)); g.computeBoundingSphere(); out[k] = g;
    }
    return out;
  }
}
// wall-local frame: P(u,d,h) (u along wall, d = inward normal, h up) → three
function mkFrame(OX, OY, p0, t, n) {
  const P = (u, d, h) => new THREE.Vector3((p0[0] + t[0] * u * 1000 + n[0] * d * 1000 - OX) / 1000, h, -(p0[1] + t[1] * u * 1000 + n[1] * d * 1000 - OY) / 1000);
  const o = P(0, 0, 0);
  P.t3 = P(1, 0, 0).sub(o); P.n3 = P(0, 1, 0).sub(o); P.up = new THREE.Vector3(0, 1, 0); return P;
}
const UV4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
function lbox(gb, key, P, u0, u1, d0, d1, h0, h1, sides = 'fltrb') {
  const q = (pts, f) => gb.quad(key, pts, f, UV4);
  if (sides.includes('f')) q([P(u0, d1, h0), P(u1, d1, h0), P(u1, d1, h1), P(u0, d1, h1)], P.n3);
  if (sides.includes('l')) q([P(u0, d0, h0), P(u0, d1, h0), P(u0, d1, h1), P(u0, d0, h1)], P.t3.clone().negate());
  if (sides.includes('r')) q([P(u1, d0, h0), P(u1, d1, h0), P(u1, d1, h1), P(u1, d0, h1)], P.t3);
  if (sides.includes('t')) q([P(u0, d0, h1), P(u1, d0, h1), P(u1, d1, h1), P(u0, d1, h1)], P.up);
  if (sides.includes('b') && h0 > 0.01) q([P(u0, d0, h0), P(u1, d0, h0), P(u1, d1, h0), P(u0, d1, h0)], P.up.clone().negate());
}
function rquad(gb, key, P, u0, u1, d, h0, h1, facing, uv) {   // quad on plane d=const
  gb.quad(key, [P(u0, d, h0), P(u1, d, h0), P(u1, d, h1), P(u0, d, h1)], facing || P.n3, uv || UV4);
}


// ---------- 엘리베이터 홀: 크림 라임스톤 패널 + 오크 포털 + 새틴 브론즈 2짝 문 + 천장 코브 LED + 호출 버튼
function buildHallSeg(gb, F, s, L) {
  const ev = s.elev !== undefined ? s.elev / 1000 : null, PW = 0.62;
  const runs = ev === null ? [[0, L]] : [[0, ev - PW], [ev + PW, L]];
  const SU = 2.4, SV = 1.8;
  for (const [r0, r1] of runs) {
    if (r1 - r0 < 0.02) continue;
    rquad(gb, 'stone', F, r0, r1, D_PANEL, 0, H_CEIL, null, [[r0 / SU, 0], [r1 / SU, 0], [r1 / SU, H_CEIL / SV], [r0 / SU, H_CEIL / SV]]);
    lbox(gb, 'bronzeD', F, r0, r1, D_PLINTH, D_PANEL + 0.014, 0, 0.08, 'ft');                        // 얇은 다크 브론즈 걸레받이
    gb.quad('led', [F(r0, D_PANEL + 0.006, H_CEIL - 0.004), F(r1, D_PANEL + 0.006, H_CEIL - 0.004), F(r1, D_PANEL + 0.04, H_CEIL - 0.004), F(r0, D_PANEL + 0.04, H_CEIL - 0.004)], F.up.clone().negate(), UV4);   // 천장 코브 LED
    gb.quad('glowC', [F(r0, D_PANEL + 0.002, H_CEIL), F(r1, D_PANEL + 0.002, H_CEIL), F(r1, D_PANEL + 0.002, 1.45), F(r0, D_PANEL + 0.002, 1.45)], F.n3, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  if (ev === null) return;
  const e = ev, hd = 2.12, DB = -0.16, DF = D_PANEL + 0.012;
  lbox(gb, 'oak', F, e - PW, e - 0.5, DB, DF, 0, H_CEIL, 'fltr');                                      // 깊게 들어간 오크 문설주
  lbox(gb, 'oak', F, e + 0.5, e + PW, DB, DF, 0, H_CEIL, 'fltr');
  lbox(gb, 'oak', F, e - PW, e + PW, DB, DF, hd, H_CEIL, 'fb');                                         // 천장까지 올라가는 우드 트랜섬
  gb.quad('led', [F(e - PW, DF + 0.004, H_CEIL - 0.004), F(e + PW, DF + 0.004, H_CEIL - 0.004), F(e + PW, D_PANEL + 0.04, H_CEIL - 0.004), F(e - PW, D_PANEL + 0.04, H_CEIL - 0.004)], F.up.clone().negate(), UV4);
  gb.quad('glowC', [F(e - PW, DF + 0.002, H_CEIL), F(e + PW, DF + 0.002, H_CEIL), F(e + PW, DF + 0.002, hd), F(e - PW, DF + 0.002, hd)], F.n3, [[0, 1], [1, 1], [1, 0.45], [0, 0.45]]);
  rquad(gb, 'dark', F, e - 0.5, e + 0.5, DB, 0, hd);
  lbox(gb, 'bronzeS', F, e - 0.5, e - 0.002, -0.14, -0.11, 0.006, hd, 'f');                           // 새틴 브론즈 2짝 문
  lbox(gb, 'bronzeS', F, e + 0.002, e + 0.5, -0.14, -0.11, 0.006, hd, 'f');
  lbox(gb, 'dark', F, e - 0.006, e + 0.006, -0.17, -0.1095, 0.006, hd, 'f');                          // 중앙 이음선
  lbox(gb, 'bronzeD', F, e - 0.5, e + 0.5, DB, DF, 0, 0.006, 'ft');
  // 호출 버튼 플레이트
  const pu = e + PW + 0.30;
  lbox(gb, 'bronzeD', F, pu - 0.04, pu + 0.04, D_PANEL, D_PANEL + 0.012, 0.90, 1.14, 'fltr');
  rquad(gb, 'call', F, pu - 0.04, pu + 0.04, D_PANEL + 0.0125, 0.90, 1.14);
}

// ---------- shared (per plan) pieces
function buildPlan(OX, OY, plan) {
  const gb = new GB();
  for (const s of plan.segs) {
    const F = mkFrame(OX, OY, s.p0, s.t, s.n), L = s.L / 1000;
    const hall = s.p0[0] >= 114200 && s.p0[0] <= 117800 && s.p1[0] >= 114200 && s.p1[0] <= 117800 && s.p0[1] < 1413100 && s.p1[1] < 1413100;
    if (hall) { buildHallSeg(gb, F, s, L); continue; }
    const runs = [[0, L]];
    for (const [r0, r1] of runs) {
      if (r1 - r0 < 0.02) continue;
      const uvp = h => [[r0 / 0.9, h[0] / H_CEIL], [r1 / 0.9, h[0] / H_CEIL], [r1 / 0.9, h[1] / H_CEIL], [r0 / 0.9, h[1] / H_CEIL]];
      rquad(gb, 'panel', F, r0, r1, D_PANEL, H_PL, H_CEIL, null, uvp([H_PL, H_CEIL]));
      rquad(gb, 'plinth', F, r0, r1, D_PLINTH, 0, H_PL);
      gb.quad('plinth', [F(r0, D_PLINTH, H_PL), F(r1, D_PLINTH, H_PL), F(r1, D_PANEL, H_PL), F(r0, D_PANEL, H_PL)], F.up.clone().negate(), UV4);
      gb.quad('led', [F(r0, D_PLINTH + 0.004, H_PL - 0.002), F(r1, D_PLINTH + 0.004, H_PL - 0.002), F(r1, D_PANEL - 0.004, H_PL - 0.002), F(r0, D_PANEL - 0.004, H_PL - 0.002)], F.up.clone().negate(), UV4);
      gb.quad('glow', [F(r0, D_PLINTH + 0.003, H_PL), F(r1, D_PLINTH + 0.003, H_PL), F(r1, D_PLINTH + 0.003, 0.0), F(r0, D_PLINTH + 0.003, 0.0)], F.n3, [[0, 1], [1, 1], [1, 0], [0, 0]]);
      gb.quad('glowF', [F(r0, D_PLINTH, 0.007), F(r1, D_PLINTH, 0.007), F(r1, 0.30, 0.007), F(r0, 0.30, 0.007)], F.up, [[0, 1], [1, 1], [1, 0], [0, 0]]);
      gb.quad('shadow', [F(r0, D_PANEL, H_CEIL - 0.002), F(r1, D_PANEL, H_CEIL - 0.002), F(r1, D_PANEL + 0.035, H_CEIL - 0.002), F(r0, D_PANEL + 0.035, H_CEIL - 0.002)], F.up.clone().negate(), UV4);
    }
    const ret = (u, dir) => gb.quad('panel', [F(u, -0.16, 0), F(u, D_PANEL, 0), F(u, D_PANEL, H_CEIL), F(u, -0.16, H_CEIL)], dir, [[0, 0], [0.3, 0], [0.3, 1], [0, 1]]);
    if (s.ra) ret(0, F.t3.clone().negate()); if (s.rb) ret(L, F.t3);
  }
  // 바닥(카펫) + 천장
  const pts = plan.poly.map(([X, Y]) => new THREE.Vector2(X / 1000, Y / 1000));
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  const V = (i, h) => new THREE.Vector3((plan.poly[i][0] - OX) / 1000, h, -(plan.poly[i][1] - OY) / 1000);
  for (const [a, b, c] of tris) {
    gb.tri('carpet', V(a, 0.004), V(b, 0.004), V(c, 0.004), new THREE.Vector3(0, 1, 0), p => [(p.x + 200) / 0.8, (p.z + 200) / 0.8]);
    gb.tri('ceil', V(a, H_CEIL), V(b, H_CEIL), V(c, H_CEIL), new THREE.Vector3(0, -1, 0), p => [p.x, p.z]);
  }
  return gb.geoms();
}

// ---------- per-floor pieces (doors, plaques)
function buildDoors(OX, OY, plan, fid, rooms, openRooms) {
  const gb = new GB(); const fn = +fid[0]; const atlas = [];
  for (const g of plan.gaps) {
    if (g.w > 1500) continue;                               // 넓은 개구부(홀·공용공간)는 문 없음
    const p0 = [g.c[0] - g.t[0] * 550, g.c[1] - g.t[1] * 550];
    const F = mkFrame(OX, OY, p0, g.t, g.n);
    const fire = g.n[1] > 0.5 && g.c[0] > 117668 && g.c[0] < 120468 && g.c[1] < 1413500;
    const south = g.n[1] > 0.5;                              // 복도 안쪽이 +y → 방은 남쪽
    let best = null;
    for (const l of plan.labels) { const okSide = south ? l.y < g.c[1] : l.y > g.c[1]; if (!okSide) continue; const d = Math.abs(l.x - g.c[0]); if (!best || d < best.d) best = { d, l }; }
    const num = best ? +/#-(\d)/.exec(best.l.t)?.[1] : 0;
    const isOpen = rooms.some(r => r.storey === fid && g.c[0] > r.zone[0] - 500 && g.c[0] < r.zone[2] + 500 && g.c[1] > r.zone[1] - 800 && g.c[1] < r.zone[3] + 800);
    // 프레임
    const FK = fire ? 'fdframe' : 'oak';
    lbox(gb, FK, F, 0, 0.03, -0.15, D_PANEL, 0, 2.45); lbox(gb, FK, F, W_DOOR - 0.03, W_DOOR, -0.15, D_PANEL, 0, 2.45); lbox(gb, FK, F, 0, W_DOOR, -0.15, D_PANEL, 2.40, 2.45);
    rquad(gb, 'panel', F, 0, W_DOOR, D_PANEL, 2.45, H_CEIL, null, [[0, .94], [1.22, .94], [1.22, 1], [0, 1]]);
    lbox(gb, 'bronzeD', F, 0.03, W_DOOR - 0.03, -0.15, -0.0, 0, 0.006, 'ft');   // 문턱
    if (fire) {
      lbox(gb, 'fire', F, 0.04, W_DOOR - 0.04, -0.06, -0.02, 0.006, 2.40, 'fltr');
      lbox(gb, 'metal', F, 0.10, 0.14, -0.02, -0.012, 0.98, 1.04); lbox(gb, 'metal', F, 0.10, 0.28, -0.012, 0.002, 0.995, 1.01);
      continue;
    }
    lbox(gb, 'oak', F, 0.03, 0.20, -0.06, 0.0, 0.006, 2.40, 'fltr');            // 옆 우드 패널
    lbox(gb, 'oak', F, 0.20, 0.23, -0.06, 0.02, 0.006, 2.40, 'fltr');           // 중간 문설주
    if (!isOpen) {
      lbox(gb, 'oakD', F, 0.23, W_DOOR - 0.03, -0.07, -0.02, 0.006, 2.395, 'fltr');   // 도어 리프(수직 결 오크)
      lbox(gb, 'metal', F, 0.265, 0.305, -0.02, -0.012, 0.985, 1.025);                // 레버 로즈
      lbox(gb, 'metal', F, 0.285, 0.41, -0.012, 0.002, 0.995, 1.01);                   // 슬림 레버
      rquad(gb, 'glowD', F, 0.23, W_DOOR - 0.03, -0.017, 1.55, 2.395, null, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    rquad(gb, 'glowD', F, 0.03, 0.23, 0.002, 1.55, 2.385, null, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    lbox(gb, 'led', F, 0.03, W_DOOR - 0.03, -0.02, 0.004, 2.385, 2.40, 'b');          // 문틀 상단 LED
    // 호실 플레이트 + 얇은 우드 선반
    lbox(gb, 'oak', F, 0.045, 0.185, 0.0, 0.032, 1.395, 1.412);
    lbox(gb, 'dark', F, 0.055, 0.175, 0.0, 0.006, 1.425, 1.49, 'f');
    const idx = (fn - 2) * 8 + (num - 1), col = idx % 8, row = Math.floor(idx / 8);
    const u0 = col / 8, u1 = (col + 1) / 8, v1 = 1 - row / 8, v0 = 1 - (row + 1) / 8;
    gb.quad('plaque', [F(0.06, 0.0075, 1.43), F(0.17, 0.0075, 1.43), F(0.17, 0.0075, 1.485), F(0.06, 0.0075, 1.485)], F.n3, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    atlas.push(fn * 100 + num);
  }
  return gb.geoms();
}

export function buildCorridors({ NAV, OX, OY, floors, data }) {
  const T = makeTextures();
  const M = {
    panel: new THREE.MeshStandardMaterial({ map: T.panel, roughness: 0.92, metalness: 0, color: 0xffffff }),
    plinth: new THREE.MeshStandardMaterial({ color: 0xd6d0c7, roughness: 0.7 }),
    carpet: new THREE.MeshStandardMaterial({ map: T.carpet, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    ceil: new THREE.MeshStandardMaterial({ color: 0xb4a799, roughness: 0.95 }),
    shadow: new THREE.MeshBasicMaterial({ color: 0x4d4237 }),
    led: new THREE.MeshBasicMaterial({ color: 0xffdfae }),
    glow: new THREE.MeshBasicMaterial({ map: T.glow, color: 0xb87a3e, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    glowF: new THREE.MeshBasicMaterial({ map: T.glow, color: 0x5a3716, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    glowD: new THREE.MeshBasicMaterial({ map: T.glow, color: 0x6b4420, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    oak: new THREE.MeshStandardMaterial({ map: T.oak, roughness: 0.62, metalness: 0 }),
    oakD: new THREE.MeshStandardMaterial({ map: T.oak, roughness: 0.58, metalness: 0, color: 0xf2e6d4 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.4, metalness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2c2723, roughness: 0.6 }),
    fire: new THREE.MeshStandardMaterial({ color: 0x55524d, roughness: 0.45 }),
    fdframe: new THREE.MeshStandardMaterial({ color: 0x3a3835, roughness: 0.5 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x7a6044, roughness: 0.75, metalness: 0.15 }),
    bronzeD: new THREE.MeshStandardMaterial({ color: 0x4a3a2b, roughness: 0.45, metalness: 0.6 }),
    stone: new THREE.MeshStandardMaterial({ map: T.stone, roughness: 0.85, metalness: 0 }),
    bronzeS: new THREE.MeshBasicMaterial({ map: T.bronzeS, color: 0xcdbb9c }),   // 새틴 브론즈: 램프 핫스팟이 생기지 않도록 라이팅 비반응(굽기 그라데이션)
    call: new THREE.MeshBasicMaterial({ map: T.call, color: 0xe8dcc6 }),
    glowC: new THREE.MeshBasicMaterial({ map: T.glow, color: 0x57391a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    plaque: new THREE.MeshBasicMaterial({ map: T.atlas, color: 0xd9cdb8 }),
  };
  // scene.environment(RoomEnvironment IBL)는 방향성이 있어 좌우 벽 톤이 달라짐 → 복도 재질만 검정 큐브맵으로 IBL 차단, 반구광+램프로 균일하게 조명
  const blk = document.createElement('canvas'); blk.width = blk.height = 1; blk.getContext('2d').fillRect(0, 0, 1, 1);
  const noEnv = new THREE.CubeTexture([blk, blk, blk, blk, blk, blk]); noEnv.needsUpdate = true;
  for (const m of Object.values(M)) if (m.isMeshStandardMaterial) { m.envMap = noEnv; m.envMapIntensity = 0; }
  const planOf = id => ({ '2F': '2-3F', '3F': '2-3F', '4F': '4-6F', '5F': '4-6F', '6F': '4-6F', '7F': '7-9F', '8F': '7-9F', '9F': '7-9F' })[id];
  const shared = {};
  const add = (grp, geoms, y) => { for (const [k, g] of Object.entries(geoms)) { const m = new THREE.Mesh(g, M[k]); m.position.y = y; m.name = 'corr_' + k; if (k.startsWith('glow')) m.renderOrder = 2; m.matrixAutoUpdate = false; m.updateMatrix(); grp.add(m); } };
  let n = 0;
  for (const s of NAV.storeys) {
    const pk = planOf(s.id); if (!pk) continue;
    const plan = data[pk]; shared[pk] = shared[pk] || buildPlan(OX, OY, plan);
    add(floors[s.id], shared[pk], s.z / 1000); add(floors[s.id], buildDoors(OX, OY, plan, s.id, NAV.rooms, null), s.z / 1000); n++;
  }
  return n;
}
