// 호텔 디 아르떼 문래 — 건물 전체 VR (Phase 1): 외부 궤도 보기 + 내부 1인칭 보행 + 층 이동 + WebXR
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { buildCorridors } from './corridor.js?v=20261212g';
import { buildPiloti } from './piloti.js?v=20261212g';

const $ = s => document.querySelector(s);
const Q = new URLSearchParams(location.search);
const isTouch = matchMedia('(hover:none) and (pointer:coarse)').matches || 'ontouchstart' in window || matchMedia('(max-width: 900px)').matches;
const isNarrow = matchMedia('(max-width: 768px)').matches; document.body.classList.toggle('touch', isTouch); document.body.classList.toggle('narrow', isNarrow);
const NAV = await (await fetch('nav.json?v=20261212g')).json();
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
renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(hover:none) and (pointer:coarse)').matches ? 1.5 : 2));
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
orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.495; orbit.minDistance = 4; orbit.maxDistance = 220;
const CENTER = c2t(115693, 1414013, 16000);
orbit.target.copy(CENTER); orbitCam.position.copy(CENTER).add(new THREE.Vector3(34, 14, -52));

// ---------- loading
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const manager = { n: 0, done: 0 };
const bar = $('#ldbar'), msg = $('#ldmsg');
const load = (url, label) => new Promise((res, rej) => { manager.n++; loader.load(url, g => { manager.done++; bar.style.width = (100 * manager.done / manager.n) + '%'; res(g); }, undefined, e => { console.error(url, e); rej(e); }); });
const floors = {}; for (const id of SID) { floors[id] = new THREE.Group(); floors[id].name = 'G_' + id; scene.add(floors[id]); }
try { buildCorridors({ NAV, OX, OY, floors, data: await (await fetch('corridor.json?v=20261212g')).json() }); } catch (e) { console.warn('corridor', e); }
let piloti = null; try { piloti = buildPiloti({ OX, OY, floors, data: await (await fetch('piloti.json?v=20261212g')).json() }); window.__pilotiInfo = piloti; } catch (e) { console.warn('piloti', e); }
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
// 2F–9F: 기존 모델의 단순 브론즈 엘리베이터 문 박스는 새 엘리베이터 홀(corridor.js)로 대체 → 숨김 (1F/B1/10F는 그대로)
for (const id of ['2F', '3F', '4F', '5F', '6F', '7F', '8F', '9F']) floors[id].children.forEach(o => { if (/\|bronze$/.test(o.name || '')) o.visible = false; });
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

// ---------- 외벽 석재: 로드 시 셰이더(월드 좌표 절차식 패널) — 압축 glb/UV에 의존하지 않음
// 가정: 패널 1,200(가로)×층고/5(세로, 3,000층 = 600) 적층 줄눈, 줄눈 폭 ~5mm, 색 #DED0AC, 석재 질감은 약한 얼룩(표현용)
const STONE_HEX = 0xDED0AC;
const stoneUniforms = { uStone: { value: new THREE.Color(STONE_HEX) } };
function patchStone(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uStone = stoneUniforms.uStone;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aStone; varying vec3 vStone; varying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = aStone; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uStone; varying vec3 vStone; varying vec3 vWp; varying vec3 vWn;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vStone.x > 0.5) {
  vec3 n = abs(normalize(vWn)); float u, v;
  if (n.y > 0.7) { u = vWp.x; v = vWp.z; } else if (n.x > n.z) { u = vWp.z; v = vWp.y; } else { u = vWp.x; v = vWp.y; }
  float rh = (n.y > 0.7) ? 0.6 : vStone.z; float vv = (n.y > 0.7) ? v / rh : (v - vStone.y) / rh;
  float uu = u / 1.2; vec2 cell = vec2(floor(uu + 0.0001), floor(vv + 0.0001));
  vec2 fr = vec2(fract(uu), fract(vv)); vec2 dm = vec2(min(fr.x, 1.0 - fr.x) * 1.2, min(fr.y, 1.0 - fr.y) * rh);
  float w = fwidth(u) + fwidth(v) + 1e-4; float jw = 0.0035;
  float j = (1.0 - smoothstep(jw, jw + max(w, 0.004), min(dm.x, dm.y))) * (1.0 - smoothstep(0.015, 0.05, w));
  float panel = h21(cell + vec2(n.x > n.z ? 7.0 : 0.0, n.y > 0.7 ? 13.0 : 0.0));
  float mott = vn(vec2(u, v) * 3.1) * 0.5 + vn(vec2(u, v) * 11.0) * 0.5;
  vec3 st = uStone * 1.28 * (0.965 + 0.045 * panel + 0.04 * (mott - 0.5));
  st *= (1.0 - 0.07 * j);
  diffuseColor.rgb = st;
}`);
  };
  mat.customProgramCacheKey = () => 'stone-v5'; mat.needsUpdate = true;
}
(function applyStone() {
  const STAIR = [117668, 1409313, 120468, 1412863];
  const patched = new Set(); const nrm = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ct = new THREE.Vector3();
  const rowInfo = id => { const s = ST.find(s => s.id === id); const h = (s.top - s.z) / 1000; if (id === '1F') return [0, h / 10]; if (id === 'RF') return [s.z / 1000 - 0.2, 0.6]; return [s.z / 1000 - 0.2, h / 5]; };
  let nExt = 0, nTri = 0;
  for (const id of SID) {
    if (id === 'B1') continue; const [base, rh] = rowInfo(id);
    floors[id].traverse(o => {
      if (!o.isMesh || !o.geometry || o.userData.stone) return; const mn = o.material && o.material.name;
      if (!['stone', 'slab', 'roof', 'wall', 'core', 'soffit'].includes(mn)) return;
      const g = o.geometry; const pos = g.attributes.position; const idx = g.index; const nT = idx ? idx.count / 3 : pos.count / 3;
      const att = new Float32Array(pos.count * 3);
      o.updateWorldMatrix(true, false); const M = o.matrixWorld;
      for (let t = 0; t < nT; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(M); b.fromBufferAttribute(pos, i1).applyMatrix4(M); c.fromBufferAttribute(pos, i2).applyMatrix4(M);
        nrm.subVectors(b, a).cross(c.clone().sub(a)).normalize(); ct.copy(a).add(b).add(c).multiplyScalar(1 / 3);
        let ext = 0; const horiz = Math.abs(nrm.y) > 0.7;
        if (horiz) { ext = ((mn === 'stone') && nrm.y > 0 && (id === '1F' || !walkable(id, ...t2c(ct)))) ? 1 : 0; }
        else if (id === '1F') ext = (mn === 'stone' || mn === 'soffit') ? 1 : 0;
        else { const [X, Y] = t2c(ct); const px = X + nrm.x * 300, py = Y - nrm.z * 300; const inBox = (q, bb) => q[0] > bb[0] && q[0] < bb[2] && q[1] > bb[1] && q[1] < bb[3]; ext = (walkable(id, px, py) || walkable(id, X + nrm.x * 600, Y - nrm.z * 600) || walkable(id, X + nrm.x * 900, Y - nrm.z * 900) || inBox([px, py], STAIR) || inBox([px, py], [114963, 1410572, 117382, 1412817])) ? 0 : 1; }
        if (mn === 'roof' && horiz) ext = 0;
        if (ext) nExt++; nTri++;
        for (const k of [i0, i1, i2]) { att[k * 3] = ext; att[k * 3 + 1] = base; att[k * 3 + 2] = rh; }
      }
      g.setAttribute('aStone', new THREE.BufferAttribute(att, 3)); o.userData.stone = true;
      if (!patched.has(o.material)) { patched.add(o.material); patchStone(o.material); }
    });
  }
  console.log('stone faces', nExt, '/', nTri);
})();


// 로비: Cycles 라이트베이크(확산광+간접광+재질) → emissiveMap, 스펙큘러는 로비 실내 큐브맵(1회 캡처)으로 반사
const LOBBY_GAIN = 0.6;
function setupLobby(g) {
  const sc = NAV.lobby.bakeScale || 1;
  // 유광 대리석 벽: plaster(벽 타일) 재질을 MeshPhysicalMaterial(클리어코트)로 교체
  let wallPhys = null;
  g.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.name !== 'plaster') return;
    if (!wallPhys) {
      const s0 = o.material; wallPhys = new THREE.MeshPhysicalMaterial({ name: 'plaster', map: s0.map }); wallPhys.userData = { ...s0.userData };
      // 타일 면은 매끈(0.05), 줄눈은 더 거칠게(0.55) — 베이크한 거칠기 맵
      new THREE.TextureLoader().load('models/lobby_r5_wallrough.webp?v=20261212b', t => {
        t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
        wallPhys.roughnessMap = t; wallPhys.clearcoatRoughnessMap = t; wallPhys.needsUpdate = true;
      });
    }
    o.material = wallPhys;
  });
  // 유리: 반사 없는 얇은 유리(비스듬히 볼 때 거울처럼 보이지 않도록)
  const glassMat = new THREE.MeshBasicMaterial({ name: 'glass_basic', color: 0xdfe8ea, transparent: true, opacity: 0.10, depthWrite: false });
  g.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && /^glass/.test(o.material.name || '')) o.material = glassMat; });
  const mats = new Set();
  g.traverse(o => { if (o.isMesh) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); } });
  for (const m of mats) {
    const n = m.name || '';
    if (m.userData && m.userData.baked) {
      m.emissiveMap = m.map; m.map = null; m.emissive = new THREE.Color(1, 1, 1); m.emissiveIntensity = sc * LOBBY_GAIN;
      m.color = new THREE.Color(0, 0, 0); m.envMapIntensity = /floor/.test(n) ? 1.0 : 0.6;
      if (n === 'plaster') {  // 대리석 벽 유광: 낮은 거칠기 + 클리어코트 + 강한 환경반사
        m.emissive = new THREE.Color(1.0, 0.985, 0.965); m.emissiveIntensity *= 1.0;
        m.roughness = 1.0;  // × roughnessMap (타일면 0.05 / 줄눈 0.55)
        m.metalness = 0; m.clearcoat = 1.0; m.clearcoatRoughness = 0.5;  // × 맵 → 타일면 0.025
        m.envMapIntensity = 2.6; m.specularIntensity = 1.0; m.ior = 1.5;
      }
    } else if (/^glass/.test(n) && n !== 'glass_basic') {
      m.transmission = 0; m.transparent = true; m.opacity = 0.12; m.envMapIntensity = 0.25; m.color = new THREE.Color(0xdfe8ea); m.roughness = 0.04; m.metalness = 0; m.depthWrite = false;
    } else if (m.emissive && m.emissive.getHex() !== 0) {
      m.emissiveIntensity *= LOBBY_GAIN; m.toneMapped = true;
    }
    if (m.transmission) m.transmission = 0;
    m.needsUpdate = true;
  }
  // 로비 실내 반사용 큐브맵: 로비 중앙(바닥+1.3m)에서 1회 렌더
  requestAnimationFrame(() => {
    try {
      const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
      const cc = new THREE.CubeCamera(0.05, 60, rt);
      cc.position.copy(c2t(NAV.lobby.origin[0] + 5200, NAV.lobby.origin[1] + 2600, 1300));
      scene.add(cc);
      const vis = SID.map(id => floors[id].visible); SID.forEach(id => floors[id].visible = id === '1F');
      const env0 = scene.environment, bg0 = scene.background; scene.environment = null;
      // 고대비 캡처: 조명(발광) 재질 ×5, 배경(창·문 밖) 밝게 → 반들한 벽에 선명한 광원/창 반사
      const boosted = []; for (const m of mats) { if (!(m.userData && m.userData.baked) && m.emissive && m.emissive.getHex() !== 0) { boosted.push([m, m.emissiveIntensity]); m.emissiveIntensity *= 5; } }
      scene.background = new THREE.Color(2.4, 2.6, 3.0);
      cc.update(renderer, scene);
      boosted.forEach(([m, v]) => m.emissiveIntensity = v);
      SID.forEach((id, i) => floors[id].visible = vis[i]); scene.environment = env0; scene.background = bg0; scene.remove(cc);
      const env = pmrem.fromCubemap(rt.texture).texture;
      for (const m of mats) { if (m.isMeshBasicMaterial) continue; m.envMap = env; m.needsUpdate = true; }
      rt.dispose();
    } catch (e) { console.warn('lobby env', e); }
  });
}

// 로비 천장 국부 조명(스페큘러 하이라이트용): 1F 보행 중에만 켜짐, 거리 6.5m·decay 2
const lobbyLights = [];
function addLobbyLights() {
  for (const [x, y, z, I] of [[6700, 2150, 2450, 7], [4400, 3800, 2600, 5], [1500, 3600, 2600, 5]]) {
    const l = new THREE.PointLight(0xffd7a0, 0, 6.5, 2); l.position.copy(c2t(NAV.lobby.origin[0] + x, NAV.lobby.origin[1] + y, z)); l.userData.I = I; scene.add(l); lobbyLights.push(l);
  }
}
function updateLobbyLights() { const on = mode === 'walk' && cur === '1F'; for (const l of lobbyLights) l.intensity = on ? l.userData.I : 0; }

// ---------- detailed models (lobby + rooms), loaded after first frame
const detail = [];
async function loadDetails() {
  try {
    const lb = await load(NAV.lobby.src.replace(/^/, 'models/'));
    const g = lb.scene; g.position.copy(c2t(NAV.lobby.origin[0], NAV.lobby.origin[1], 0)); floors['1F'].add(g); detail.push(g);
    setupLobby(g); addLobbyLights();
  } catch (e) { console.warn('lobby', e); }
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
// 조명: 2F–9F 실내 보행은 태양광을 거의 끄고(벽 좌우 톤 균일) 따뜻한 반구광으로 채움. 1F/B1/RF/외부/단면은 기존 값 유지
const HEMI0 = { sky: hemi.color.clone(), gnd: hemi.groundColor.clone() }, HEMI_UP = { sky: new THREE.Color(0xfff0dc), gnd: new THREE.Color(0xc2b3a1) };
function applyLight() {
  const upper = mode === 'walk' && /^[2-9]F$/.test(cur);
  if (mode === 'walk') { walkLamp.intensity = upper ? 0.8 : 1.2; sun.intensity = upper ? 0.12 : 0.25; hemi.intensity = upper ? 3.4 : 0.75; } else { walkLamp.intensity = 0; sun.intensity = 2.2; hemi.intensity = 0.95; }
  piloti?.setActive(mode === 'ext' || (mode === 'walk' && cur === '1F'));
  if (upper) sun.position.set(0, 80, 0.01); else sun.position.set(-30, 60, 25);
  hemi.color.copy(upper ? HEMI_UP.sky : HEMI0.sky); hemi.groundColor.copy(upper ? HEMI_UP.gnd : HEMI0.gnd);
}
function placeWalk(f, X, Y, yw) {
  cur = f; const s = ST.find(s => s.id === f);
  if (!walkable(f, X, Y)) { [X, Y] = s.spawn; }
  rig.position.copy(c2t(X, Y, s.z)); if (yw !== undefined) yaw = yw; applyLight(); setVisibleFloors(); refreshUI();
}
function setMode(m) {
  mode = m; orbit.enabled = m === 'ext';
  if (m === 'walk') cut = null; applyLight();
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
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; yaw += dx * 0.004; pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * 0.004)); });
addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drag = null; });
renderer.domElement.addEventListener('dblclick', e => { if (mode === 'ext') { setMode('walk'); placeWalk('1F', ...JUMPS.street.slice(1, 3), Math.PI); } });
const joy = { x: 0, y: 0, id: null }; const jel = $('#joy'), jk = jel.querySelector('i');
jel.addEventListener('pointerdown', e => { jel.classList.add('act'); joy.id = e.pointerId; jel.setPointerCapture(e.pointerId); jm(e); e.stopPropagation(); });
jel.addEventListener('pointermove', e => { if (e.pointerId === joy.id) jm(e); });
const jend = e => { if (e.pointerId === joy.id) { jel.classList.remove('act'); joy.id = null; joy.x = joy.y = 0; jk.style.transform = ''; } };
jel.addEventListener('pointerup', jend); jel.addEventListener('pointercancel', jend); jel.addEventListener('lostpointercapture', jend);
// 모바일: 스크롤·바운스·당겨서 새로고침·핀치 확대 차단 (가로 스크롤이 필요한 하단 버튼 줄은 예외)
document.addEventListener('touchmove', e => { if (!e.target.closest?.('#jumps')) e.preventDefault(); }, { passive: false });
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (isTouch) e.preventDefault(); });
if (isNarrow) { $('#minimap').classList.remove('open'); $('#btnMap').classList.remove('on'); }   // 폰: 미니맵은 기본 접힘(▦ 버튼으로 열기)
new MutationObserver(() => { const b = $('#vrSlot button'); if (b) $('#vrSlot').classList.toggle('vr-na', /NOT (SUPPORTED|ALLOWED)/i.test(b.textContent)); }).observe($('#vrSlot'), { childList: true, subtree: true, characterData: true });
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
      const sp = (keys.ShiftLeft ? 3.2 : 1.6) * dt * Math.min(1, l) / Math.max(1, l);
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
    walkLamp.position.copy(rig.position).y += 2.3; updateLobbyLights();
    mapT += dt; if (mapT > 0.15) { mapT = 0; drawMap(); }
    renderer.render(scene, walkCam);
  } else {
    $('#lift').classList.add('hidden'); updateLobbyLights();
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
applyLight(); refreshUI(); setVisibleFloors();
$('#loader').classList.add('done');
window.__ready = false;
loadDetails().then(() => { window.__ready = true; });
window.__app = { setMode, placeWalk, goFloor, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; }, orbitCam, orbit };
