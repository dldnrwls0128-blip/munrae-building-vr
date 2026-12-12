// 1F 필로티: 600×600 다크 메탈 패널 천장 + 광섬유 별빛(InstancedMesh) + 가장자리 코브 LED + 기둥 상하 벽부등 + 다크 새틴 포장 + 주차선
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

  // ---------- 2) 광섬유 별빛 천장: 층화 지터(stratified jitter) 배치, 시드 고정 — InstancedMesh
  const cols = data.cols;
  const mk = (X, Y, h) => new THREE.Vector3((X - OX) / 1000, h, -(Y - OY) / 1000);
  let ss = 20261212; const sr = () => (ss = (ss * 16807) % 2147483647) / 2147483647;
  const CELL = 440, stars = [[], [], []];   // tiers: micro / medium / accent
  const inCols = (X, Y) => cols.some(c => X > c[0] - 80 && X < c[2] + 80 && Y > c[1] - 80 && Y < c[3] + 80);
  const seenS = new Set();
  for (const [x0, y0, x1, y1] of data.ceilRects) {
    for (let X = Math.floor(x0 / CELL) * CELL; X < x1; X += CELL) for (let Y = Math.floor(y0 / CELL) * CELL; Y < y1; Y += CELL) {
      const px = X + CELL * (0.12 + 0.76 * sr()), py = Y + CELL * (0.12 + 0.76 * sr());
      const t = sr(), c = sr(), v = sr();
      if (px < x0 + 120 || px > x1 - 120 || py < y0 + 120 || py > y1 - 120 || inCols(px, py)) continue;
      const key = Math.round(px) + ',' + Math.round(py); if (seenS.has(key)) continue; seenS.add(key);
      const tier = t < 0.65 ? 0 : t < 0.90 ? 1 : 2;
      stars[tier].push([px, py, c, v]);
    }
  }
  const starCount = stars.reduce((a, b) => a + b.length, 0);
  const rad = (inner, outer, stops) => ctex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, inner, 64, 64, outer); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false);
  const starTex = rad(0, 64, [[0, '#ffffff'], [0.22, '#f4f4f4'], [0.40, '#8a8a8a'], [0.62, '#2a2a2a'], [1, '#000']]);
  const haloTex = rad(0, 64, [[0, '#ffffff'], [0.10, '#cfcfcf'], [0.28, '#6a6a6a'], [0.55, '#222'], [1, '#000']]);
  const addMat = (tex, hex, k, extra = {}) => new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(hex).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });
  const down = s => new THREE.PlaneGeometry(s, s).rotateX(Math.PI / 2), up = s => new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2);
  const PAL = [new THREE.Color('#FFFDF5'), new THREE.Color('#FFF3D6'), new THREE.Color('#FFE4B0')];
  const TSZ = [[0.040, 0.85, 1.05], [0.066, 1.0, 1.2], [0.110, 1.15, 1.35]];
  const starMat = new THREE.MeshBasicMaterial({ map: starTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  stars.forEach((list, tier) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(down(1), starMat, list.length); const o = new THREE.Object3D();
    list.forEach((p, i) => {
      const [sz, b0, b1] = TSZ[tier]; o.position.copy(mk(p[0], p[1], Y_CEIL - 0.002 - tier * 0.0004)); o.scale.set(sz, 1, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      const col = PAL[Math.min(2, Math.floor(p[2] * 3))].clone().multiplyScalar(b0 + (b1 - b0) * p[3]); m.setColorAt(i, col);
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.renderOrder = 5; m.name = 'pil_stars_' + tier; grp.add(m);
  });
  if (stars[2].length) {
    const m = new THREE.InstancedMesh(down(0.30), addMat(haloTex, 0xFFC98A, 0.22), stars[2].length); const o = new THREE.Object3D();
    stars[2].forEach((p, i) => { o.position.copy(mk(p[0], p[1], Y_CEIL - 0.0012)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.renderOrder = 4; m.name = 'pil_star_halo'; grp.add(m);
  }

  // ---------- 2b) 로비/코어 외벽과 만나는 천장 가장자리: 따뜻한 매립 코브 LED 라인 + 빛 번짐
  const coveGlowTex = ctex(4, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#8a8a8a'); gr.addColorStop(0.6, '#222'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false);
  const coves = [
    [106693, 1414887, 123493, 1414887, 0, 1], [123493, 1408987, 123493, 1414887, 1, 0], [115018, 1408987, 123493, 1408987, 0, -1],
  ];
  const cp = [], cu = [], ci = [];
  const addQ = (pts, uvs) => { const bI = cp.length / 3; for (let i = 0; i < 4; i++) { const v = mk(pts[i][0], pts[i][1], pts[i][2]); cp.push(v.x, v.y, v.z); cu.push(uvs[i][0], uvs[i][1]); } ci.push(bI, bI + 1, bI + 2, bI, bI + 2, bI + 3); };
  for (const [x0, y0, x1, y1, nx, ny] of coves) {
    const d0 = 0.03, d1 = 0.55, yc = Y_CEIL - 0.004;
    const A = [x0 + nx * d0 * 1000, y0 + ny * d0 * 1000], B = [x1 + nx * d0 * 1000, y1 + ny * d0 * 1000], C = [x1 + nx * d1 * 1000, y1 + ny * d1 * 1000], D = [x0 + nx * d1 * 1000, y0 + ny * d1 * 1000];
    addQ([[A[0], A[1], yc], [B[0], B[1], yc], [C[0], C[1], yc], [D[0], D[1], yc]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
    const A0 = [x0 + nx * 15, y0 + ny * 15], B0 = [x1 + nx * 15, y1 + ny * 15];
    addQ([[A0[0], A0[1], Y_CEIL - 0.005], [B0[0], B0[1], Y_CEIL - 0.005], [B0[0], B0[1], Y_CEIL - 0.30], [A0[0], A0[1], Y_CEIL - 0.30]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  const cgv = new THREE.BufferGeometry(); cgv.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cgv.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); cgv.setIndex(ci);
  const coveGlow = new THREE.Mesh(cgv, addMat(coveGlowTex, 0xFFDCA8, 0.42, { side: THREE.DoubleSide })); coveGlow.renderOrder = 2; coveGlow.name = 'pil_cove_glow'; grp.add(coveGlow);
  const sp = [], si = [];
  for (const [x0, y0, x1, y1, nx, ny] of coves) {
    const bI = sp.length / 3, w = 0.03;
    for (const [X, Y] of [[x0 + nx * 10, y0 + ny * 10], [x1 + nx * 10, y1 + ny * 10], [x1 + nx * (10 + w * 1000), y1 + ny * (10 + w * 1000)], [x0 + nx * (10 + w * 1000), y0 + ny * (10 + w * 1000)]]) { const v = mk(X, Y, Y_CEIL - 0.006); sp.push(v.x, v.y, v.z); }
    si.push(bI, bI + 1, bI + 2, bI, bI + 2, bI + 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si);
  const coveStrip = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xFFE3B0, side: THREE.DoubleSide })); coveStrip.name = 'pil_cove_strip'; grp.add(coveStrip);

  // 바닥: 격자형 빛 웅덩이 제거 → 로비 입구 보행로·기둥 하부 근처의 은은한 따뜻한 바닥 빛
  const washes = [[119660, 1415600, 3.6], [119660, 1419000, 3.0]];
  for (const c of cols) washes.push([(c[0] + c[2]) / 2, c[1] - 1100, 2.4]);
  { const m = new THREE.InstancedMesh(up(1), addMat(haloTex, 0xFFB870, 0.16), washes.length); const o = new THREE.Object3D();
    washes.forEach((w, i) => { o.position.copy(mk(w[0], w[1], 0.007)); o.scale.set(w[2], 1, w[2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.renderOrder = 1; m.name = 'pil_floor_wash'; grp.add(m); }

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
  const washMat = addMat(washTex, 0xFFAE55, 0.58, { side: THREE.DoubleSide });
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
  return { setActive(on) { for (const l of pls) l.intensity = on ? l.userData.I : 0; }, count: starCount, tiers: stars.map(x => x.length) };
}
