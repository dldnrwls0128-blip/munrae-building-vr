// 호텔 디 아르떼 문래 — 건물 전체 VR (Phase 1): 외부 궤도 보기 + 내부 1인칭 보행 + 층 이동 + WebXR
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';

const $ = s => document.querySelector(s);
const Q = new URLSearchParams(location.search);
const isTouch = matchMedia('(hover:none) and (pointer:coarse)').matches;
const NAV = await (await fetch('nav.json')).json();
const [OX, OY] = NAV.origin;
const [GX0, GY0, GX1, GY1, RES] = NAV.grid;
const EYE = 1.6;
// CAD(mm, x동 y북) <-> three(m)
const c2t = (X, Y, Z = 0) => new THREE.Vector3((X - OX) / 1000, Z / 1000, -(Y - OY) / 1000);
const t2c = v => [OX + v.x * 1000, OY - v.z * 1000];
const ST = NAV.storeys; const SID = ST.map(s => s.id);
const FLOOR_NAMES = { B1: '지하1층', '1F': '1층 로비·필로티', '2F': '2층 객실', '3F': '3층 객실', '4F': '4층 객실', '5F': '5층 객실', '6F': '6층 객실', '7F': '7층 객실', '8F': '8층 객실', '9F': '9층 객실', '10F': '10층 주거', RF: '옥상·옥탑' };

// ---------- renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
$('#stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd3e3);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const hemi = new THREE.HemisphereLight(0xeef4ff, 0x7a7266, 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.set(-30, 60, 25); scene.add(sun);
const walkLamp = new THREE.PointLight(0xfff0dc, 0, 9, 1.6); scene.add(walkLamp);

const orbitCam = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 2000);
const rig = new THREE.Group(); scene.add(rig);
const walkCam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 1500); walkCam.position.set(0, EYE, 0); rig.add(walkCam);
const orbit = new OrbitControls(orbitCam, renderer.domElement);
orbit.enableDamping = true; orbit.rotateSpeed = -1; orbit.maxPolarAngle = Math.PI * 0.495; orbit.minDistance = 4; orbit.maxDistance = 220;
const CENTER = c2t(115693, 1414013, 16000);
orbit.target.copy(CENTER); orbitCam.position.copy(CENTER).add(new THREE.Vector3(34, 14, -52));

// ---------- loading
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const manager = { n: 0, done: 0 };
const bar = $('#ldbar'), msg = $('#ldmsg');
const load = (url, label) => new Promise((res, rej) => { manager.n++; loader.load(url, g => { manager.done++; bar.style.width = (100 * manager.done / manager.n) + '%'; res(g); }, undefined, e => { console.error(url, e); rej(e); }); });
const floors = {}; for (const id of SID) { floors[id] = new THREE.Group(); floors[id].name = 'G_' + id; scene.add(floors[id]); }
const siteG = new THREE.Group(); scene.add(siteG);
msg.textContent = '건물 모델 불러오는 중…';
const bld = await load('models/building.glb');
const items = []; bld.scene.traverse(o => { if (o.isMesh) items.push(o); });
for (const o of items) {
  const nm = (o.name || o.parent?.name || '');
  const m = /F_([A-Z0-9]+)\|/.exec(nm) || /F_([A-Z0-9]+)\|/.exec(o.parent?.name || '');
  const g = m && floors[m[1]] ? floors[m[1]] : siteG;
  o.updateWorldMatrix(true, false); const mw = o.matrixWorld.clone();
  g.add(o); o.matrix.copy(mw); o.matrix.decompose(o.position, o.quaternion, o.scale);
  if (o.material && o.material.transparent) { o.material.depthWrite = false; o.renderOrder = 2; }
}
// ---------- procedural surface textures (UV = 도면 m 좌표). 석재 판 1,200×600 / 바닥 타일 600각 = 표현용 가정
function gridTex(base, line, w, h, cols, rows, noise) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  if (noise) for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * noise})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  x.strokeStyle = line; x.lineWidth = 3;
  for (let i = 0; i <= cols; i++) { x.beginPath(); x.moveTo(i * w / cols, 0); x.lineTo(i * w / cols, h); x.stroke(); }
  for (let j = 0; j <= rows; j++) { x.beginPath(); x.moveTo(0, j * h / rows); x.lineTo(w, j * h / rows); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const TEX = { stone: [gridTex('#ffffff', '#b9ad9a', 512, 512, 1, 2, .05), 1 / 1.2], floor: [gridTex('#ffffff', '#8d806e', 256, 256, 1, 1, .04), 1 / 0.6], floor_core: [gridTex('#ffffff', '#7f786e', 256, 256, 1, 1, .03), 1 / 0.6] };
const doneMat = new Set();
items.forEach(o => { if (!o.isMesh || doneMat.has(o.material)) return; doneMat.add(o.material); const k = o.material.name; if (false && TEX[k]) { const [t, r] = TEX[k]; o.material.map = t.clone(); o.material.map.repeat.set(r, r); o.material.map.needsUpdate = true; o.material.needsUpdate = true; } if (k === 'floor') o.material.color.set(0x9e9180); if (k === 'wall') o.material.color.set(0xd9d2c6); });
// ---------- nav masks
const masks = {};
async function loadMask(s) {
  const img = new Image(); img.src = s.mask; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
  masks[s.id] = { w: img.width, h: img.height, d: cx.getImageData(0, 0, img.width, img.height).data, img };
}
await Promise.all(ST.map(loadMask));
const walkable = (id, X, Y) => { const m = masks[id]; const px = Math.floor((X - GX0) / RES), py = Math.floor((GY1 - Y) / RES); if (px < 0 || py < 0 || px >= m.w || py >= m.h) return false; return m.d[(py * m.w + px) * 4] > 128; };

// ---------- detailed models (lobby + rooms), loaded after first frame
const detail = [];
async function loadDetails() {
  try {
    const lb = await load(NAV.lobby.src.replace(/^/, 'models/'));
    const g = lb.scene; g.position.copy(c2t(NAV.lobby.origin[0], NAV.lobby.origin[1], 0)); floors['1F'].add(g); detail.push(g);
  } catch (e) { }
  for (const r of NAV.rooms) {
    try {
      const gl = await load('models/room_' + r.id + '.glb'); const g = gl.scene;
      const rm = []; g.traverse(o => { if (!o.isMesh) return; const bb = new THREE.Box3().setFromObject(o); const sz = bb.getSize(new THREE.Vector3()); if (/backdrop|skyline/i.test(o.name) || Math.max(sz.x, sz.z) > 7 || bb.max.z > 0.6 || bb.min.z < -6.2) rm.push(o); }); rm.forEach(o => o.parent.remove(o));
      const st = ST.find(s => s.id === r.storey);
      const holder = new THREE.Group(); holder.position.copy(c2t(r.origin[0], r.origin[1], st.z));
      holder.rotation.y = r.rot * Math.PI / 180; if (r.mirror) holder.scale.x = -1;
      holder.add(g); floors[r.storey].add(holder); detail.push(holder);
    } catch (e) { }
  }
  toast('로비·객실 상세 모델 준비 완료');
}

// ---------- state
let mode = 'ext', cur = '1F', cut = null; // cut: hide floors above (exterior)
let yaw = 0, pitch = 0;
const keys = {};
function setVisibleFloors() {
  const ci = cut === null ? 99 : SID.indexOf(cut);
  SID.forEach((id, i) => floors[id].visible = i <= ci);
  if (mode === 'walk') { const wi = SID.indexOf(cur); SID.forEach((id, i) => floors[id].visible = i <= wi + 1 || i >= SID.length); }
}
function buildFloorButtons() {
  const nav = $('#floors'); nav.innerHTML = '';
  const all = document.createElement('button'); all.textContent = '전체'; all.dataset.f = '*'; nav.appendChild(all);
  for (const id of SID) { const b = document.createElement('button'); b.textContent = id; b.dataset.f = id; nav.appendChild(b); }
  nav.onclick = e => { const f = e.target.dataset.f; if (!f) return; if (f === '*') { cut = null; if (mode === 'walk') setMode('ext'); refreshUI(); setVisibleFloors(); return; } goFloor(f); };
}
function refreshUI() {
  document.querySelectorAll('#floors button').forEach(b => b.classList.toggle('on', mode === 'walk' ? b.dataset.f === cur : (cut === null ? b.dataset.f === '*' : b.dataset.f === cut)));
  $('#btnExt').classList.toggle('on', mode === 'ext'); $('#btnWalk').classList.toggle('on', mode === 'walk');
  $('#where').textContent = mode === 'walk' ? `${cur} · ${FLOOR_NAMES[cur]} (내부 보행)` : (cut ? `${cut} 이하 단면 보기` : '외부 전경');
  $('#help').classList.toggle('hidden', mode !== 'walk' || renderer.xr.isPresenting);
  $('#joy').classList.toggle('hidden', !(mode === 'walk' && isTouch));
  $('#mmTitle').textContent = `${mode === 'walk' ? cur : (cut || '1F')} 평면 (보행 가능 범위)`;
  drawMap();
}
function goFloor(f) {
  if (mode === 'walk') { const s = ST.find(s => s.id === f); placeWalk(f, s.spawn[0], s.spawn[1], yaw); toast(`${f} · ${FLOOR_NAMES[f]}`); }
  else { cut = f; const s = ST.find(s => s.id === f); orbit.target.copy(c2t(115693, 1414013, s.z + 1500)); setVisibleFloors(); }
  refreshUI();
}
function placeWalk(f, X, Y, yw) {
  cur = f; const s = ST.find(s => s.id === f);
  if (!walkable(f, X, Y)) { [X, Y] = s.spawn; }
  rig.position.copy(c2t(X, Y, s.z)); if (yw !== undefined) yaw = yw; setVisibleFloors(); refreshUI();
}
function setMode(m) {
  mode = m; orbit.enabled = m === 'ext';
  if (m === 'walk') { cut = null; walkLamp.intensity = 1.2; sun.intensity = 0.25; hemi.intensity = 0.75; } else { walkLamp.intensity = 0; sun.intensity = 2.2; hemi.intensity = 0.95; }  // 실내: 그림자 없는 태양광이 벽을 통과하지 않도록 약하게
  setVisibleFloors(); refreshUI();
}
$('#btnExt').onclick = () => { setMode('ext'); };
$('#btnWalk').onclick = () => { setMode('walk'); placeWalk(cur === 'RF' ? '1F' : cur, ...ST.find(s => s.id === cur).spawn, yaw); };
$('#btnMap').onclick = () => { $('#minimap').classList.toggle('open'); $('#btnMap').classList.toggle('on'); };
$('#btnFS').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); };
// quick jumps (CAD mm)
const JUMPS = {
  lobby: ['1F', 121218, 1414150, Math.PI],
  a1: ['4F', 122300, 1415400, 0], a2: ['4F', 109000, 1415400, 0], b1: ['4F', 109900, 1412300, Math.PI], c1: ['7F', 117000, 1415300, 0],
  street: ['1F', 118000, 1426500, Math.PI], roof: ['RF', 116168, 1413500, 0],
};
$('#jumps').onclick = e => { const k = e.target.dataset.go; if (!k) return; const [f, X, Y, yw] = JUMPS[k]; if (mode !== 'walk') setMode('walk'); placeWalk(f, X, Y, yw); pitch = 0; toast(e.target.textContent); };
let tt; function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 1600); }
// lift (stair / elevator proximity)
const STAIR = [117668, 1409313, 120468, 1412863];
function nearCore(X, Y) { const ev = [114963, 1410572, 117382, 1412817]; const near = (b, d) => X > b[0] - d && X < b[2] + d && Y > b[1] - d && Y < b[3] + d; return near(STAIR, 1200) || near(ev, 1400); }
function stepFloor(d) { const i = SID.indexOf(cur) + d; if (i < 0 || i >= SID.length) return; const [X, Y] = t2c(rig.position); const f = SID[i]; placeWalk(f, X, Y); if (!walkable(f, X, Y)) { } toast(`${f} · ${FLOOR_NAMES[f]}`); }
$('#liftUp').onclick = () => stepFloor(1); $('#liftDn').onclick = () => stepFloor(-1);

// ---------- input: keys, drag look, joystick
addEventListener('keydown', e => { keys[e.code] = true; if (mode === 'walk') { if (e.code === 'KeyE' || e.code === 'PageUp') stepFloor(1); if (e.code === 'KeyQ' || e.code === 'PageDown') stepFloor(-1); } });
addEventListener('keyup', e => keys[e.code] = false);
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { if (mode !== 'walk') return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; yaw -= dx * 0.004; pitch = Math.max(-1.2, Math.min(1.2, pitch - dy * 0.004)); });
addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drag = null; });
renderer.domElement.addEventListener('dblclick', e => { if (mode === 'ext') { setMode('walk'); placeWalk('1F', ...JUMPS.street.slice(1, 3), Math.PI); } });
const joy = { x: 0, y: 0, id: null }; const jel = $('#joy'), jk = jel.querySelector('i');
jel.addEventListener('pointerdown', e => { joy.id = e.pointerId; jel.setPointerCapture(e.pointerId); jm(e); e.stopPropagation(); });
jel.addEventListener('pointermove', e => { if (e.pointerId === joy.id) jm(e); });
const jend = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; jk.style.transform = ''; } };
jel.addEventListener('pointerup', jend); jel.addEventListener('pointercancel', jend);
function jm(e) { const r = jel.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; jk.style.transform = `translate(${x * 35}px,${y * 35}px)`; }

// ---------- WebXR
const vrBtn = VRButton.createButton(renderer); vrBtn.id = 'vrBtn'; $('#vrSlot').appendChild(vrBtn);
const cf = new XRControllerModelFactory(); const ctrls = [];
for (let i = 0; i < 2; i++) { const g = renderer.xr.getControllerGrip(i); g.add(cf.createControllerModel(g)); rig.add(g); ctrls.push(renderer.xr.getController(i)); rig.add(ctrls[i]); }
renderer.xr.addEventListener('sessionstart', () => { if (mode !== 'walk') { setMode('walk'); placeWalk('1F', ...JUMPS.lobby.slice(1, 3), JUMPS.lobby[3]); } walkCam.position.set(0, 0, 0); pitch = 0; refreshUI(); });
renderer.xr.addEventListener('sessionend', () => { walkCam.position.set(0, EYE, 0); refreshUI(); });
let snapLock = false, btnLock = false;
function xrInput(dt) {
  const ses = renderer.xr.getSession(); if (!ses) return [0, 0];
  let mx = 0, my = 0;
  for (const src of ses.inputSources) {
    const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0], gp.axes[1]];
    if (src.handedness === 'left') { mx = ax[0]; my = ax[1]; const up = gp.buttons[5]?.pressed, dn = gp.buttons[4]?.pressed; if ((up || dn) && !btnLock) { btnLock = true; stepFloor(up ? 1 : -1); } if (!up && !dn) btnLock = btnLock && false; }
    if (src.handedness === 'right') { if (Math.abs(ax[0]) > 0.7 && !snapLock) { snapLock = true; yaw += ax[0] > 0 ? Math.PI / 6 : -Math.PI / 6; } if (Math.abs(ax[0]) < 0.3) snapLock = false;
      const up = gp.buttons[5]?.pressed, dn = gp.buttons[4]?.pressed; if ((up || dn) && !btnLock) { btnLock = true; stepFloor(up ? 1 : -1); } }
  }
  if (!ses.inputSources.some(s => s.gamepad && (s.gamepad.buttons[4]?.pressed || s.gamepad.buttons[5]?.pressed))) btnLock = false;
  return [mx, my];
}

// ---------- minimap
const mm = $('#mmCanvas'), mmx = mm.getContext('2d');
const MMB = [104500, 1405500, 126500, 1424000];
function drawMap() {
  const id = mode === 'walk' ? cur : (cut || '1F'); const m = masks[id]; if (!m) return;
  const sx = (MMB[0] - GX0) / RES, sy = (GY1 - MMB[3]) / RES, sw = (MMB[2] - MMB[0]) / RES, sh = (MMB[3] - MMB[1]) / RES;
  mmx.fillStyle = '#222'; mmx.fillRect(0, 0, mm.width, mm.height);
  mmx.globalAlpha = 0.85; mmx.drawImage(m.img, sx, sy, sw, sh, 0, 0, mm.width, mm.height); mmx.globalAlpha = 1;
  const labs = NAV.labels[ST.find(s => s.id === id).plan] || [];
  mmx.fillStyle = '#7a5a2a'; mmx.font = '11px sans-serif';
  for (const l of labs) { if (!l.t.startsWith('#-')) continue; mmx.fillText(l.t, (l.x - MMB[0]) / RES * mm.width / sw - 8, (MMB[3] - l.y) / RES * mm.height / sh); }
  if (mode === 'walk') { const [X, Y] = t2c(rig.position); const px = (X - MMB[0]) / RES * mm.width / sw, py = (MMB[3] - Y) / RES * mm.height / sh; mmx.fillStyle = '#e33'; mmx.beginPath(); mmx.arc(px, py, 5, 0, 7); mmx.fill(); mmx.strokeStyle = '#e33'; mmx.lineWidth = 2; mmx.beginPath(); mmx.moveTo(px, py); const yy = rigYaw(); mmx.lineTo(px - Math.sin(yy) * 14, py - Math.cos(yy) * 14); mmx.stroke(); }
}
function rigYaw() { if (renderer.xr.isPresenting) { const e = new THREE.Euler().setFromQuaternion(walkCam.getWorldQuaternion(new THREE.Quaternion()), 'YXZ'); return e.y; } return yaw; }

// ---------- loop
const clock = new THREE.Clock(); let mapT = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (mode === 'walk') {
    rig.rotation.y = -yaw; if (!renderer.xr.isPresenting) walkCam.rotation.set(-pitch, 0, 0, 'YXZ');
    let fx = 0, fz = 0;
    if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1; if (keys.KeyA || keys.ArrowLeft) fx -= 1; if (keys.KeyD || keys.ArrowRight) fx += 1;
    fx += joy.x; fz += joy.y;
    const [xmx, xmy] = xrInput(dt); fx += xmx; fz += xmy;
    const l = Math.hypot(fx, fz);
    if (l > 0.05) {
      const sp = (keys.ShiftLeft ? 3.2 : 1.6) * dt / Math.max(1, l);
      const yy = rigYaw(); const sx = Math.sin(yy), cz = Math.cos(yy);
      // three: forward = (-sin(yaw)?) rig.rotation.y = -yaw => forward vector (sin(yaw)*?..)
      const dxw = (fx * cz + fz * -sx) * sp * -1 * -1, dzw = (fx * sx + fz * cz) * sp;
      const p = rig.position.clone();
      const tryMove = (nx, nz) => { const [X, Y] = t2c(new THREE.Vector3(nx, 0, nz)); return walkable(cur, X, Y); };
      const vx = fx * Math.cos(-yy) + fz * Math.sin(-yy), vz = -fx * Math.sin(-yy) + fz * Math.cos(-yy);
      const nx = p.x + vx * sp, nz = p.z + vz * sp;
      if (tryMove(nx, nz)) { rig.position.x = nx; rig.position.z = nz; }
      else if (tryMove(nx, p.z)) rig.position.x = nx; else if (tryMove(p.x, nz)) rig.position.z = nz;
    }
    const [X, Y] = t2c(rig.position); $('#lift').classList.toggle('hidden', !nearCore(X, Y));
    walkLamp.position.copy(rig.position).y += 2.3;
    mapT += dt; if (mapT > 0.15) { mapT = 0; drawMap(); }
    renderer.render(scene, walkCam);
  } else {
    $('#lift').classList.add('hidden');
    orbit.update(); renderer.render(scene, orbitCam);
  }
});
addEventListener('resize', () => { for (const c of [orbitCam, walkCam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } renderer.setSize(innerWidth, innerHeight); });

// ---------- start
buildFloorButtons();
const start = Q.get('mode');
if (start === 'walk') { setMode('walk'); const f = Q.get('f') || '1F'; const s = ST.find(s => s.id === f); placeWalk(f, +(Q.get('x') || s.spawn[0]), +(Q.get('y') || s.spawn[1]), +(Q.get('yaw') || 0)); pitch = +(Q.get('pitch') || 0); }
else if (Q.get('cut')) { cut = Q.get('cut'); goFloor(cut); }
else if (Q.get('go') && JUMPS[Q.get('go')]) { const [f, X, Y, yw] = JUMPS[Q.get('go')]; setMode('walk'); placeWalk(f, X, Y, yw); }
refreshUI(); setVisibleFloors();
$('#loader').classList.add('done');
window.__ready = false;
loadDetails().then(() => { window.__ready = true; });
window.__app = { setMode, placeWalk, goFloor, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; }, orbitCam, orbit };
