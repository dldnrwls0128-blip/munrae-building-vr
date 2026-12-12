// 1F 필로티: 600×600 다크 메탈 패널 천장 + 패널당 전구색 다운라이트 1개(InstancedMesh) + 기둥 상하 벽부등 + 다크 새틴 포장 + 주차선
import * as THREE from 'three';

const PANEL = 600, Y_CEIL = 4.647;
function ctex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function buildPiloti({ OX, OY, floors, data }) {
  const g1 = floors['1F']; const grp = new THREE.Group(); grp.name = 'piloti'; g1.add(grp);
  const T = (X, Y, h) => new THREE.Vector3((X - OX) / 1000, h, -(Y - OY) / 1000);
  const noEnv = (() => { const b = document.createElement('canvas'); b.width = b.height = 1; b.getContext('2d').fillRect(0, 0, 1, 1); const c = new THREE.CubeTexture([b, b, b, b, b, b]); c.needsUpdate = true; return c; })();

  // ---------- 1) 600×600 패널 천장 (필로티 하부 소핏 아래 3mm에 씌움 — 원 소핏 메쓰는 그대로 둠)
  const panelTex = ctex(128, 128, (g, w, h) => {
    g.fillStyle = '#4a4745'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,240,225' : '0,0,0'},${0.02 + rnd() * 0.04})`; g.fillRect(rnd() * w, rnd() * h, 1, 1 + rnd() * 2); }
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a7572'; g.fillRect(3, 3, w - 3, 1); g.fillRect(3, 3, 1, h - 3);      // 패널 모서리 하이라이트
    g.fillStyle = '#080707'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);                // 얇은 어두운 줄눈 (≈14mm)
  });
  panelTex.wrapS = panelTex.wrapT = THREE.RepeatWrapping;
  const ceilMat = new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.5, metalness: 0.25, envMap: noEnv, envMapIntensity: 0, emissive: new THREE.Color(0.32, 0.31, 0.3), emissiveMap: panelTex });
  const pos = [], uv = [], idx = [];
  for (const [x0, y0, x1, y1] of data.ceilRects) {
    const b = pos.length / 3;
    for (const [X, Y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const p = T(X, Y, Y_CEIL); pos.push(p.x, p.y, p.z); uv.push((X - data.X0) / PANEL, (data.Y0 - Y) / PANEL); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  let cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(idx);
  cg.computeVertexNormals(); if (cg.attributes.normal.getY(0) > 0) { cg.setIndex(idx.map((v, i, a) => i % 3 === 1 ? a[i + 1] : i % 3 === 2 ? a[i - 1] : v)); cg.computeVertexNormals(); }   // 아래를 향하도록
  const ceil = new THREE.Mesh(cg, ceilMat); ceil.name = 'pil_ceiling'; grp.add(ceil);

  // ---------- 2) 1,200×1,200 간격 다운라이트(패널 2칸마다 1개) (전구색, 1인치 Ø≈26mm 렌즈 + 트림링) — InstancedMesh
  const cols = data.cols; const lights = [], seen = new Set();
  for (const [x0, y0, x1, y1] of data.ceilRects) for (let k = -2; k < 70; k++) for (let j = -2; j < 40; j++) {
    const cx = data.X0 + PANEL * (k + 0.5), cy = data.Y0 - PANEL * (j + 0.5);
    if (cx < x0 + 100 || cx > x1 - 100 || cy < y0 + 100 || cy > y1 - 100) continue;
    if (cols.some(c => cx > c[0] - 60 && cx < c[2] + 60 && cy > c[1] - 60 && cy < c[3] + 60)) continue;
    if (((k % 2) + 2) % 2 !== 0 || ((j % 2) + 2) % 2 !== 0) continue;   // 전구 간격 1,200×1,200: 패널 2칸마다 1개
    const key = k + ',' + j; if (seen.has(key)) continue; seen.add(key); lights.push([cx, cy, k, j]);
  }
  const rad = (inner, outer, stops) => ctex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, inner, 64, 64, outer); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false);
  const haloTex = rad(0, 64, [[0, '#ffffff'], [0.10, '#cfcfcf'], [0.28, '#6a6a6a'], [0.55, '#222'], [1, '#000']]);
  const coreTex = rad(0, 64, [[0, '#ffffff'], [0.18, '#d8d8d8'], [0.45, '#555'], [1, '#000']]);
  const lensTex = ctex(128, 128, (g, w, h) => {
    g.fillStyle = '#0d0c0b'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();                         // 트림 링
    g.strokeStyle = '#55504a'; g.lineWidth = 2; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.stroke();
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 33); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.55, '#fff1cc'); gr.addColorStop(1, '#ffd890'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 33, 0, 7); g.fill();   // 렌즈 (#FFF1CC)
  });
  const addMat = (tex, hex, k, extra = {}) => new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(hex).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });
  const down = s => new THREE.PlaneGeometry(s, s).rotateX(Math.PI / 2), up = s => new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2);
  const inst = (geo, mat, pts, y, order) => { const m = new THREE.InstancedMesh(geo, mat, pts.length); const o = new THREE.Object3D(); pts.forEach((p, i) => { const v = T(p[0], p[1], y); o.position.copy(v); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.renderOrder = order; grp.add(m); return m; };
  inst(down(0.8), addMat(haloTex, 0xFFB85C, 0.30), lights, Y_CEIL - 0.0015, 3).name = 'pil_halo';
  inst(down(0.2), addMat(coreTex, 0xFFC878, 0.9), lights, Y_CEIL - 0.0025, 4).name = 'pil_core';
  const lensM = new THREE.MeshBasicMaterial({ map: lensTex, transparent: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  inst(down(0.052), lensM, lights, Y_CEIL - 0.0035, 5).name = 'pil_lens';
  // 바닥 빛 웅덩이: 1.2m 간격(격자 2칸마다), 로비 정면부는 제외(로비 바닥으로 번지지 않게)
  const pools = lights.filter(l => !(l[0] > 114668 - 1300 && l[0] < 123343 + 1300 && l[1] < 1415112 + 1300));
  inst(up(3.2), addMat(haloTex, 0xFFB85C, 0.12), pools, 0.007, 1).name = 'pil_pools';

  // ---------- 3) 바닥: 다크 새틴 아스팔트 + 주차선 + 방향 화살표 (가정)
  const asTex = ctex(256, 256, (g, w, h) => {
    g.fillStyle = '#3b3b3e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 40 + rnd() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v + 2},${0.25 + rnd() * 0.4})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5); }
  });
  asTex.wrapS = asTex.wrapT = THREE.RepeatWrapping;
  const floorMat = new THREE.MeshStandardMaterial({ map: asTex, color: 0x8a8a8a, roughness: 0.55, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const fp = [], fu = [];
  for (const ring of data.apron) {
    const pts = ring.map(([X, Y]) => new THREE.Vector2(X, Y)); const tri = THREE.ShapeUtils.triangulateShape(pts, []);
    for (const [a, b, c] of tri) for (const i of [a, b, c]) { const p = T(ring[i][0], ring[i][1], 0.004); fp.push(p.x, p.y, p.z); fu.push(ring[i][0] / 2000, ring[i][1] / 2000); }
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); fg.computeVertexNormals();
  if (fg.attributes.normal.getY(0) < 0) { const a = fg.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } fg.computeVertexNormals(); }
  const floor = new THREE.Mesh(fg, floorMat); floor.name = 'pil_floor'; grp.add(floor);
  // 흰 선(주차면: CAD '일반주차' 3개 사각형 · 선폭 100mm) + 화살표(가정)
  const lp = [];
  const quad = (a, b, c, d) => { for (const [p, q, r] of [[a, b, c], [a, c, d]]) for (const v of [p, q, r]) { const t = T(v[0], v[1], 0.0065); lp.push(t.x, t.y, t.z); } };
  const seg = (x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2; quad([x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]); };
  for (const [x0, y0, x1, y1] of data.stalls) { seg(x0 - 50, y0, x1 + 50, y0, 100); seg(x0 - 50, y1, x1 + 50, y1, 100); seg(x0, y0, x0, y1, 100); seg(x1, y0, x1, y1, 100); }
  const [ax, ay0, ay1, ay2] = data.arrow; seg(ax, ay0, ax, ay1, 300); quad([ax - 450, ay1], [ax + 450, ay1], [ax, ay2], [ax, ay2]);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.computeVertexNormals();
  if (lg.attributes.normal.getY(0) < 0) { const a = lg.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } lg.computeVertexNormals(); }
  const lineMesh = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0xcfcbc2, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide })); lineMesh.name = 'pil_lines'; grp.add(lineMesh);

  // ---------- 4) 기둥 상하 벽부등 (북·남 면) + 석재면 위 빛 번짐(가산 블렌딩 — 그림자맵 없음)
  const faces = [];
  for (const c of cols) { const cx = (c[0] + c[2]) / 2, w = Math.min(c[2] - c[0], 1100) / 1000; faces.push({ X: cx, Y: c[3], n: new THREE.Vector3(0, 0, -1), w }); faces.push({ X: cx, Y: c[1], n: new THREE.Vector3(0, 0, 1), w }); }
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.26, 0.09), new THREE.MeshStandardMaterial({ color: 0x1a1a1b, roughness: 0.5, metalness: 0.4 }), faces.length);
  const slit = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.008, 0.05), new THREE.MeshBasicMaterial({ color: 0xffe3ac }), faces.length * 2);
  const washGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const washTex = ctex(128, 256, (g, w, h) => {
    g.save(); g.translate(w / 2, h); g.scale(1, 2.0); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 120); gr.addColorStop(0, '#fff'); gr.addColorStop(0.2, '#c0c0c0'); gr.addColorStop(0.55, '#4a4a4a'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(-w / 2, -h, w, h); g.restore();
    g.globalCompositeOperation = 'multiply'; const hg = g.createLinearGradient(0, 0, w, 0); hg.addColorStop(0, '#000'); hg.addColorStop(0.18, '#fff'); hg.addColorStop(0.82, '#fff'); hg.addColorStop(1, '#000'); g.fillStyle = hg; g.fillRect(0, 0, w, h);
  }, false);
  const washMat = addMat(washTex, 0xFFAE55, 0.7, { side: THREE.DoubleSide });
  const wash = new THREE.InstancedMesh(washGeo, washMat, faces.length * 2); wash.frustumCulled = false; wash.renderOrder = 2;
  const o = new THREE.Object3D(), HS = 2.35;
  faces.forEach((f, i) => {
    const base = T(f.X, f.Y, HS), rotY = f.n.z < 0 ? Math.PI : 0;
    o.rotation.set(0, rotY, 0); o.scale.set(1, 1, 1); o.position.copy(base).addScaledVector(f.n, 0.045); o.updateMatrix(); body.setMatrixAt(i, o.matrix);
    for (const [s, dy] of [[0, 0.13], [1, -0.13]]) { o.position.copy(base).addScaledVector(f.n, 0.05); o.position.y += dy; o.updateMatrix(); slit.setMatrixAt(i * 2 + s, o.matrix); }
    o.position.copy(base).addScaledVector(f.n, 0.005); o.position.y = HS + 0.14; o.scale.set(f.w * 0.98, 1.75, 1); o.updateMatrix(); wash.setMatrixAt(i * 2, o.matrix);       // 위로
    o.position.y = HS - 0.14; o.scale.set(f.w * 0.98, -1.45, 1); o.updateMatrix(); wash.setMatrixAt(i * 2 + 1, o.matrix);                                              // 아래로
  });
  for (const m of [body, slit, wash]) { m.instanceMatrix.needsUpdate = true; grp.add(m); }
  body.name = 'pil_sconce'; wash.name = 'pil_wash';

  // ---------- 5) 국소 PointLight (1F 보행/외부일 때만): 로비·상층으로 번지지 않도록 반경 3.1m, 로비 전면(Y 1415112)에서 ≥0.4m 이격
  const pls = cols.map(c => { const l = new THREE.PointLight(0xffb870, 0, 3.1, 2); l.position.copy(T((c[0] + c[2]) / 2, c[1] - 800, 2.6)); l.userData.I = 3.2; scene_add(l); return l; });
  function scene_add(l) { grp.add(l); }
  return { setActive(on) { for (const l of pls) l.intensity = on ? l.userData.I : 0; }, count: lights.length, pools: pools.length };
}
