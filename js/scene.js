import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const canvas = document.getElementById('scene');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
/* How sharp the picture is. A computer that can't keep up gets a lighter one, a step at a time (see watchSpeed). */
const LEVELS = lowPower ? [{ ratio: 1, blur: false }, { ratio: 0.75, blur: false }]
  : [{ ratio: 1.25, blur: true }, { ratio: 1, blur: true }, { ratio: 1, blur: false }, { ratio: 0.75, blur: false }];
let level = 0;
renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[0].ratio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
/* Only the pen ever moves, so the shadows are drawn again when it does and not for every frame. */
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const MAXAN = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d1c);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.2;
const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 95);

/* helpers */
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const canv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXAN; return t; };
const std = (color, roughness = 0.7, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const put = (parent, mesh, x = 0, y = 0, z = 0, cast = true, recv = true) => { mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = recv; parent.add(mesh); return mesh; };
const rbox = (w, h, d, r, s = 3) => new RoundedBoxGeometry(w, h, d, s, r);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const HAND = '500 40px Caveat, cursive';
const UI = (w, s) => `${w} ${s}px Nunito, sans-serif`;
const textures = [];

/* lights */
const hemi = new THREE.HemisphereLight(0x4a5590, 0x20160f, 0.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe0b0, 2.5);
sun.position.set(5, 11, -7);
scene.add(sun, sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 4, far: 26 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;

/* desk */
function woodCanvas() {
  const c = canv(2048, 1024), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 1024);
  grd.addColorStop(0, '#9e6b45'); grd.addColorStop(0.5, '#93613e'); grd.addColorStop(1, '#a1704a');
  g.fillStyle = grd; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 34; i++) {
    const y = rnd() * 1024, h = rr(8, 50);
    g.fillStyle = rnd() > 0.5 ? `rgba(80,45,25,${rr(0.04, 0.1)})` : `rgba(200,150,100,${rr(0.04, 0.09)})`;
    g.beginPath();
    for (let x = 0; x <= 2048; x += 64) g.lineTo(x, y + Math.sin(x / 300 + i) * 14);
    for (let x = 2048; x >= 0; x -= 64) g.lineTo(x, y + h + Math.sin(x / 300 + i) * 14);
    g.fill();
  }
  for (let i = 0; i < 300; i++) {
    const y0 = rnd() * 1024, f = rr(200, 600), amp = rr(2, 10), ph = rnd() * 6;
    g.strokeStyle = `rgba(70,38,20,${rr(0.04, 0.13)})`; g.lineWidth = rr(1.5, 3.2);
    g.beginPath();
    for (let x = -20; x <= 2068; x += 24) { const y = y0 + Math.sin(x / f + ph) * amp + Math.sin(x / 53 + ph * 3) * 1.2; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke();
  }
  for (let k = 0; k < 3; k++) {
    const cx = rr(200, 1850), cy = rr(100, 900);
    for (let r = 4; r < 44; r += 6) { g.strokeStyle = `rgba(70,38,20,${0.14 - r * 0.002})`; g.lineWidth = 2.5; g.beginPath(); g.ellipse(cx, cy, r * 3, r, 0, 0, 7); g.stroke(); }
  }
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 2048, y = rnd() * 1024, a = rnd() * 6.28, l = rr(8, 40);
    g.strokeStyle = `rgba(240,215,185,${rr(0.06, 0.16)})`; g.lineWidth = rr(1.2, 2.5);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 25; i++) { g.fillStyle = 'rgba(50,30,15,.12)'; g.beginPath(); g.ellipse(rnd() * 2048, rnd() * 1024, rr(2, 6), rr(1, 3), rnd() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(90,55,30,.13)'; g.lineWidth = 7; g.beginPath(); g.arc(940, 870, 62, 0.3, 5.6); g.stroke();
  return c;
}
const deskTex = ctex(woodCanvas());
const deskMat = new THREE.MeshPhysicalMaterial({ map: deskTex, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.28 });
const desk = put(scene, new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 6.5), deskMat), 0, -0.2, -0.15, false, true);
const legMat = std(0x7a4f33, 0.6);
for (const [x, z] of [[-6.5, -3.0], [6.5, -3.0], [-6.5, 2.7], [6.5, 2.7]]) put(scene, new THREE.Mesh(new THREE.BoxGeometry(0.45, 7, 0.45), legMat), x, -3.9, z, false, false);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), std(0x2e221c, 0.85));
floor.rotation.x = -Math.PI / 2; floor.position.set(0, -7.4, 4); scene.add(floor);

/* wall and window */
const W = { x0: -3.2, x1: 4.4, y0: 1.6, y1: 6.8 };
const wallMat = std(0xd8c7b2, 0.95);
const wallBox = (x0, x1, y0, y1) => put(scene, new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.2), wallMat), (x0 + x1) / 2, (y0 + y1) / 2, -3.9, false, true);
wallBox(-16, W.x0, -7.4, 14); wallBox(W.x1, 16, -7.4, 14);
wallBox(W.x0, W.x1, W.y1, 14); wallBox(W.x0, W.x1, -7.4, W.y0);
const windowFrame = new THREE.Group();
const frameMat = std(0xf1e9dc, 0.55);
const ww = W.x1 - W.x0, wh = W.y1 - W.y0, wcx = (W.x0 + W.x1) / 2, wcy = (W.y0 + W.y1) / 2;
const fb = (w, h, d, x, y, z) => put(windowFrame, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat), x, y, z, false, true);
fb(ww + 0.3, 0.15, 0.34, wcx, W.y1 + 0.02, -3.84);
fb(0.15, wh, 0.34, W.x0 - 0.02, wcy, -3.84);
fb(0.15, wh, 0.34, W.x1 + 0.02, wcy, -3.84);
fb(ww + 0.7, 0.14, 0.6, wcx, W.y0 - 0.05, -3.64);
fb(0.09, wh, 0.12, wcx, wcy, -3.9);
fb(ww, 0.09, 0.12, wcx, W.y0 + wh * 0.55, -3.9);
scene.add(windowFrame);

/* fairy lights */
const lightPts = [];
for (let i = 0; i <= 16; i++) { const x = W.x0 - 0.3 + i * (ww + 0.6) / 16; lightPts.push(new THREE.Vector3(x, 7.05 - 0.3 * Math.abs(Math.sin(i / 16 * Math.PI * 3)), -3.62)); }
const lightCurve = new THREE.CatmullRomCurve3(lightPts);
scene.add(new THREE.Mesh(new THREE.TubeGeometry(lightCurve, 120, 0.016, 6), std(0x2a2522, 0.6)));
const bulbMatF = new THREE.MeshBasicMaterial({ color: 0xffc77a, toneMapped: false });
const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 12, 8), bulbMatF, 20);
const tmp = new THREE.Object3D();
for (let i = 0; i < 20; i++) { tmp.position.copy(lightCurve.getPointAt((i + 0.5) / 20)).add(new THREE.Vector3(0, -0.07, 0.02)); tmp.updateMatrix(); bulbs.setMatrixAt(i, tmp.matrix); }
scene.add(bulbs);

/* sky */
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uDay: { value: 0 }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uDay,uTime;
  float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*ns(p);p*=2.03;a*=.5;}return v;}
  void main(){
    float y=vUv.y;
    vec3 n=mix(vec3(.06,.045,.1),vec3(.008,.01,.035),smoothstep(.2,.8,y));
    vec3 d=mix(vec3(.95,.68,.45),vec3(.16,.36,.72),smoothstep(.2,.8,y));
    float c=fbm(vec2(vUv.x*5.+uTime*.003,y*3.));
    float cl=smoothstep(.48,.75,c)*smoothstep(.25,.5,y);
    d=mix(d,vec3(1.,.94,.86),cl*.85);
    n=mix(n,vec3(.09,.07,.12),cl*.7);
    float s=distance(vUv*vec2(2.,1.),vec2(1.3,.5));
    d+=vec3(1.,.75,.45)*smoothstep(.45,.0,s)*.45;
    gl_FragColor=vec4(mix(n,d,uDay),1.);
  }`,
  depthWrite: false,
});
put(scene, new THREE.Mesh(new THREE.PlaneGeometry(170, 85), skyMat), 0, 12, -44, false, false);

/* city */
const cityMats = [];
const facadeCols = ['#6f6a70', '#857063', '#9c9184', '#5f6670', '#7d6a5c', '#8e8a86', '#a08c7a'];
const litCols = ['#ffcf8a', '#ffbd70', '#ffe1b0', '#f7c08a', '#ffd59a'];
const roofMat = std(0x55504e, 0.9);
const tankMat = std(0x6b5444, 0.85), tankCap = std(0x4a3d35, 0.8);
function building(x, z, w, d, top, tint) {
  const base = -16, H = top - base;
  const cols = Math.max(3, Math.round(w * 1.5)), rows = Math.round(H * 1.3), cw = 16;
  const c1 = canv(cols * cw, rows * cw), c2 = canv(cols * cw, rows * cw);
  const g1 = c1.getContext('2d'), g2 = c2.getContext('2d');
  g1.fillStyle = pick(facadeCols); g1.fillRect(0, 0, c1.width, c1.height);
  g2.fillStyle = '#000'; g2.fillRect(0, 0, c2.width, c2.height);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const wx = c * cw + 4, wy = r * cw + 4, w2 = cw - 8, h2 = cw - 6;
    g1.fillStyle = '#3b4454'; g1.fillRect(wx, wy, w2, h2);
    g1.fillStyle = 'rgba(210,225,240,.28)'; g1.fillRect(wx, wy, w2, h2 * 0.4);
    const q = rnd();
    if (q < 0.3) {
      g2.fillStyle = pick(litCols); g2.fillRect(wx, wy, w2, h2);
      const k = rnd();
      if (k < 0.3) { const cc = pick(['#a5583f', '#6f7f58', '#b08e66', '#82566e']); g2.fillStyle = cc; g2.fillRect(wx, wy, w2 * 0.35, h2); g2.fillRect(wx + w2 * 0.65, wy, w2 * 0.35, h2); g1.fillStyle = cc; g1.fillRect(wx, wy, w2 * 0.3, h2); }
      else if (k < 0.45) { g2.fillStyle = '#16240f'; g2.beginPath(); g2.ellipse(wx + w2 / 2, wy + h2 - 1, w2 * 0.32, h2 * 0.38, 0, 0, 7); g2.fill(); }
    } else if (q < 0.36) { g2.fillStyle = '#5a6aa8'; g2.fillRect(wx, wy, w2, h2); }
  }
  const t1 = ctex(c1), t2 = ctex(c2);
  const mat = new THREE.MeshStandardMaterial({ map: t1, emissiveMap: t2, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.85, color: tint });
  cityMats.push(mat);
  put(scene, new THREE.Mesh(new THREE.BoxGeometry(w, H, d), [mat, mat, roofMat, roofMat, mat, mat]), x, base + H / 2, z, false, false);
  if (rnd() < 0.5) {
    const tk = new THREE.Group();
    tk.position.set(x + rr(-w / 4, w / 4), top, z + rr(-d / 4, d / 4));
    put(tk, new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.8, 16), tankMat), 0, 0.9, 0, false, false);
    put(tk, new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.3, 16), tankCap), 0, 1.45, 0, false, false);
    for (const [lx, lz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) put(tk, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), tankCap), lx, 0.25, lz, false, false);
    scene.add(tk);
  }
}
const near = [[-8, 3.2], [-4.6, 1.9], [-1.2, 4.4], [2.6, 2.4], [6.2, 5.0], [10, 3.0]];
near.forEach(([x, t]) => building(x, -9.5, rr(2.6, 3.3), 2.5, t, 0xffffff));
for (let x = -15; x < 18; x += rr(3, 4)) building(x, -16.5, rr(2.4, 3.2), 3, rr(4.5, 9.5), 0xdedde8);
for (let x = -20; x < 22; x += rr(2.8, 3.6)) building(x, -27, rr(2.4, 3.2), 3, rr(7, 14), 0xa8acc4);

/* soft points */
const softMats = [];
function softPoints(n) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), a = new Float32Array(n), s = new Float32Array(n), col = new Float32Array(n * 3).fill(1);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(a, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(s, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 }, uMul: { value: 1 } }, vertexColors: true,
    vertexShader: 'attribute float aAlpha; attribute float aSize; varying float vA; varying vec3 vC; uniform float uScale; void main(){ vA=aAlpha; vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=aSize*uScale/-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying float vA; varying vec3 vC; uniform float uMul; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d); gl_FragColor=vec4(vC,a*a*vA*uMul); }',
    transparent: true, depthWrite: false,
  });
  softMats.push(mat);
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  return { pts, pos, a, s, col, geo, mat };
}
const street = softPoints(70);
for (let i = 0; i < 70; i++) {
  street.pos.set([rr(-24, 26), rr(-4, 0.4), rr(-20, -36)], i * 3);
  street.a[i] = rr(0.5, 0.9); street.s[i] = rr(0.6, 1.3);
  const c = new THREE.Color(pick(['#ffb45e', '#ffd08a', '#fff0d0', '#ff9a5a']));
  street.col.set([c.r * 1.6, c.g * 1.6, c.b * 1.6], i * 3);
}

/* falling rain outside */
const RAIN = lowPower ? 160 : 420;
const rainPos = new Float32Array(RAIN * 6);
const rainSeed = [];
for (let i = 0; i < RAIN; i++) rainSeed.push([rr(W.x0 - 2, W.x1 + 2), rnd() * 9, rr(-4.3, -9), rr(0.7, 1.2)]);
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0x8f9ad0, transparent: true, opacity: 0.3, depthWrite: false });
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
scene.add(rain);

/* drops on glass */
const glassMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uRain: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uTime,uRain;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float layer(vec2 uv,float sc,float t){
    vec2 g=uv*vec2(sc,sc*.45);
    float off=h(vec2(floor(g.x),3.1));
    g.y+=t*(.05+off*.05)+off*10.;
    vec2 id=floor(g); vec2 f=fract(g)-.5;
    float n=h(id);
    if(n<.4) return 0.;
    float ph=fract(t*.12+n*7.);
    float y=.42-ph*ph*.84;
    float x=(n-.5)*.5+sin(g.y*3.+n*6.)*.05;
    float drop=smoothstep(.13,.07,length((f-vec2(x,y))*vec2(1.,2.2)));
    float above=step(y,f.y)*(1.-clamp((f.y-y)*1.4,0.,1.));
    float trail=smoothstep(.03,.0,abs(f.x-x))*above*.35;
    float bead=smoothstep(.06,.02,length(vec2(f.x-x,(fract((f.y-y)*5.)-.5)*.5)))*above;
    return max(drop,max(trail,bead*.8));
  }
  float stat(vec2 uv,float t){
    vec2 g=uv*vec2(42.,30.); vec2 id=floor(g); vec2 f=fract(g)-.5;
    float n=h(id+7.); vec2 p=vec2(h(id+1.),h(id+2.))-.5;
    float fade=sin(fract(t*.05+n)*3.1416);
    return smoothstep(.22,.05,length(f-p*.6))*step(.55,n)*fade;
  }
  void main(){
    vec2 uv=vUv*vec2(1.46,1.);
    float m=layer(uv,9.,uTime)+layer(uv*1.3+.37,12.,uTime*.9)*.8+stat(uv,uTime);
    m=clamp(m,0.,1.);
    gl_FragColor=vec4(vec3(.75,.8,.95),m*.32*uRain);
  }`,
  transparent: true, depthWrite: false,
});
const glass = put(scene, new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), glassMat), wcx, wcy, -3.87, false, false);

/* mug */
const mug = new THREE.Group();
mug.position.set(-1.9, 0, 0.9);
mug.rotation.y = 0.15;
const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf8f1e4, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.14 });
const bodyMat = ceramic.clone(); bodyMat.color.set(0xffffff); bodyMat.vertexColors = true;
const prof = [[0, 0.012], [0.28, 0], [0.36, 0.01], [0.405, 0.05], [0.42, 0.12], [0.425, 0.3], [0.425, 0.78], [0.42, 0.84], [0.41, 0.872], [0.396, 0.888], [0.379, 0.886], [0.368, 0.872], [0.365, 0.84], [0.365, 0.15], [0.3, 0.13], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y));
const mugGeo = new THREE.LatheGeometry(prof, 72);
{
  const p = mugGeo.attributes.position, cols = new Float32Array(p.count * 3);
  const cream = new THREE.Color(0xf8f1e4), rim = new THREE.Color(0xc99a72), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.copy(cream).lerp(rim, ss(0.85, 0.878, p.getY(i))); cols.set([c.r, c.g, c.b], i * 3); }
  mugGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
}
put(mug, new THREE.Mesh(mugGeo, bodyMat));
const cremaC = canv(256, 256);
{ const g = cremaC.getContext('2d'); const rg = g.createRadialGradient(128, 128, 10, 128, 128, 128); rg.addColorStop(0, '#2e1a10'); rg.addColorStop(0.7, '#3d2416'); rg.addColorStop(0.93, '#7a5236'); rg.addColorStop(1, '#a07250'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256); }
const coffee = put(mug, new THREE.Mesh(new THREE.CircleGeometry(0.367, 48), new THREE.MeshPhysicalMaterial({ map: ctex(cremaC), roughness: 0.12, clearcoat: 1 })), 0, 0.76, 0, false, true);
coffee.rotation.x = -Math.PI / 2;
const handle = put(mug, new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 18, 40, Math.PI), ceramic), 0.39, 0.45, 0);
handle.rotation.z = -Math.PI / 2;
function earShape(s) {
  const sh = new THREE.Shape();
  sh.moveTo(-0.13 * s, 0); sh.lineTo(0.13 * s, 0);
  sh.quadraticCurveTo(0.12 * s, 0.06 * s, 0.035 * s, 0.17 * s);
  sh.quadraticCurveTo(0, 0.215 * s, -0.035 * s, 0.17 * s);
  sh.quadraticCurveTo(-0.12 * s, 0.06 * s, -0.13 * s, 0);
  return sh;
}
const earGeo = new THREE.ExtrudeGeometry(earShape(1), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 5, curveSegments: 16 }); earGeo.translate(0, 0, -0.02);
const innerGeo = new THREE.ExtrudeGeometry(earShape(0.58), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 3, curveSegments: 12 }); innerGeo.translate(0, 0, -0.003);
const pinkMat = std(0xefb2c1, 0.55);
for (const s of [-1, 1]) {
  const a = s * 0.62, ear = new THREE.Group();
  ear.position.set(Math.sin(a) * 0.39, 0.8, Math.cos(a) * 0.39);
  ear.rotation.y = a;
  put(ear, new THREE.Mesh(earGeo, ceramic));
  put(ear, new THREE.Mesh(innerGeo, pinkMat), 0, 0.035, 0.04, false, false);
  mug.add(ear);
}
const R = 0.425;
const onFace = (obj, x, y, off) => { const g = new THREE.Group(); g.add(obj); const a = Math.asin(x / R); g.position.set(Math.sin(a) * (R + off), y, Math.cos(a) * (R + off)); g.rotation.y = a; mug.add(g); };
const inkMat = std(0x3a2a2e, 0.45);
for (const s of [-1, 1]) {
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 10, 28, Math.PI), inkMat); eye.rotation.z = Math.PI; onFace(eye, s * 0.19, 0.5, 0.006);
  const blush = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 28), pinkMat); blush.rotation.x = Math.PI / 2; onFace(blush, s * 0.27, 0.37, 0.011);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.009, 8, 20, Math.PI), inkMat); mouth.rotation.z = Math.PI; mouth.position.x = s * 0.027; onFace(mouth, 0, 0.31, 0.004);
}
const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.04, 3), std(0xdc8fa4, 0.5)); nose.rotation.z = Math.PI; nose.scale.z = 0.5; onFace(nose, 0, 0.38, 0.01);
scene.add(mug);
const MUGTOP = new THREE.Vector3(-1.9, 0.84, 0.9);

/* steam */
const steam = softPoints(90);
const steamSeeds = Array.from({ length: 90 }, () => rnd());

/* laptop */
const laptop = new THREE.Group();
laptop.position.set(1.6, 0, -1.3);
laptop.rotation.y = -0.08;
const alu = std(0x8e9299, 0.35, 0.65);
const bezel = std(0x111216, 0.4);
put(laptop, new THREE.Mesh(rbox(3.2, 0.16, 2.2, 0.06), alu), 0, 0.08, 0);
put(laptop, new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.02, 1.05), std(0x2a2c31, 0.7)), 0, 0.157, -0.42, false, true);
const keys = new THREE.InstancedMesh(rbox(0.18, 0.04, 0.16, 0.015, 2), std(0x1c1d21, 0.55), 70);
let ki = 0;
for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { tmp.position.set(-1.33 + c * 0.205, 0.17, -0.85 + r * 0.2); tmp.scale.set(r === 4 && c > 4 && c < 9 ? 1 : 1, 1, 1); tmp.updateMatrix(); keys.setMatrixAt(ki++, tmp.matrix); }
keys.castShadow = false; keys.receiveShadow = true;
laptop.add(keys);
put(laptop, new THREE.Mesh(rbox(1.2, 0.02, 0.72, 0.008, 2), std(0x9a9ea5, 0.3, 0.5)), 0, 0.156, 0.58, false, true);
const lid = new THREE.Group();
lid.position.set(0, 0.16, -1.08); lid.rotation.x = -0.3;
put(lid, new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 0.07), [alu, alu, alu, alu, bezel, alu]), 0, 1.05, 0);
const scrC = canv(1280, 800), sg = scrC.getContext('2d'), scrTex = ctex(scrC);
const display = put(lid, new THREE.Mesh(new THREE.PlaneGeometry(3.02, 1.89), new THREE.MeshBasicMaterial({ map: scrTex, color: new THREE.Color(1.3, 1.3, 1.3) })), 0, 1.07, 0.039, false, false);
laptop.add(lid);
scene.add(laptop);

/* sticky notes */
function sticky(color, lines, withBox) {
  const c = canv(256, 256), t = ctex(c);
  const draw = (tick = 0) => {
    const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, 0, 256, 46);
    g.fillStyle = '#3a3340'; g.font = '500 46px Caveat, cursive';
    lines.forEach((l, i) => g.fillText(l, withBox && i === 0 ? 74 : 24, 112 + i * 54));
    if (withBox) {
      g.strokeStyle = '#3a3340'; g.lineWidth = 5; g.strokeRect(26, 82, 36, 36);
      if (tick > 0) {
        const pts = [[24, 96], [44, 120], [80, 66]];
        const l1 = Math.hypot(20, 24), l2 = Math.hypot(36, 54), L = (l1 + l2) * tick;
        g.strokeStyle = '#3d7a4a'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(...pts[0]);
        if (L <= l1) g.lineTo(24 + 20 * L / l1, 96 + 24 * L / l1);
        else { g.lineTo(...pts[1]); const k = (L - l1) / l2; g.lineTo(44 + 36 * k, 120 - 54 * k); }
        g.stroke();
      }
    }
    t.needsUpdate = true;
  };
  draw();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.62), [std(color, 0.9), std(color, 0.9), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), std(color, 0.9), std(color, 0.9), std(color, 0.9)]);
  mesh.castShadow = true; mesh.receiveShadow = false;
  return { mesh, draw };
}
const st1 = sticky('#f6df86', ['english essay', 'intro + thesis'], false);
st1.mesh.rotation.set(Math.PI / 2, 0, 0.07); st1.mesh.position.set(-1.38, 1.9, 0.05); lid.add(st1.mesh);
const st2 = sticky('#f3b9c4', ['read ch. 4', 'tonight'], false);
st2.mesh.rotation.set(Math.PI / 2, 0, -0.05); st2.mesh.position.set(1.42, 1.35, 0.05); lid.add(st2.mesh);
const st3 = sticky('#bfe0b2', ['maths hw', 'p. 112'], true);
st3.mesh.rotation.y = 0.12; st3.mesh.position.set(1.12, 0.168, 0.68); laptop.add(st3.mesh);
st1.mesh.rotation.order = 'XYZ';

/* notebook */
const notebook = new THREE.Group();
notebook.position.set(2.3, 0, 1.0);
notebook.rotation.y = 0.1;
put(notebook, new THREE.Mesh(rbox(3.12, 0.04, 2.12, 0.015, 2), std(0x5c4636, 0.75)), 0, 0.02, 0);
function edgeTex() {
  const c = canv(256, 64), g = c.getContext('2d');
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 256, 64);
  for (let y = 4; y < 64; y += 6) { g.fillStyle = `rgba(150,130,100,${rr(0.08, 0.18)})`; g.fillRect(0, y, 256, 2); }
  return ctex(c);
}
const pageEdge = new THREE.MeshStandardMaterial({ map: edgeTex(), roughness: 0.9 });
const pageCanv = [canv(512, 683), canv(512, 683)];
const pageTex = pageCanv.map(ctex);
const pages = [-1, 1].map((s, i) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 2.0), [pageEdge, pageEdge, new THREE.MeshStandardMaterial({ map: pageTex[i], roughness: 0.92 }), pageEdge, pageEdge, pageEdge]);
  m.rotation.z = s * 0.035;
  return put(notebook, m, s * 0.77, 0.1, 0);
});
put(notebook, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.6), std(0x9b3b3b, 0.6)), 0.3, 0.044, 1.25, false, false);
const WRITE = 'small steps, steady hands.';
let writeW = 360;
function ruled(g, hl) {
  g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 512, 683);
  g.strokeStyle = 'rgba(110,135,170,.22)'; g.lineWidth = 2;
  for (let y = 102; y < 683; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.fillStyle = 'rgba(244,214,70,.55)'; hl.forEach(([x, y, w]) => g.fillRect(x, y - 32, w, 38));
  g.fillStyle = '#2c3355'; g.font = HAND;
}
function drawLeft() {
  const g = pageCanv[0].getContext('2d');
  ruled(g, [[50, 196, 330], [50, 388, 250]]);
  g.fillText('tues · study plan', 50, 92);
  g.fillRect(50, 104, 240, 3);
  ['• maths hw  p. 112–118', '• essay: intro + thesis', '• read ch. 4, take notes', '• english: 3 pages', '• focus: 4 rounds'].forEach((l, i) => g.fillText(l, 50, 146 + i * 48 + (i > 0 ? 2 : 0)));
  g.strokeStyle = '#2c3355'; g.lineWidth = 3; g.beginPath(); g.arc(400, 560, 30, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(378, 538); g.lineTo(384, 515); g.lineTo(394, 532); g.moveTo(406, 532); g.lineTo(416, 515); g.lineTo(422, 538); g.stroke();
  pageTex[0].needsUpdate = true;
}
let lastWrite = -1;
function drawRight(p) {
  const q = Math.round(p * 80) / 80;
  if (q === lastWrite) return; lastWrite = q;
  const g = pageCanv[1].getContext('2d');
  ruled(g, [[40, 196, 300]]);
  g.fillText('notes · ch. 4', 40, 92);
  ['– outline first, then draft', '– one task per session', '– breaks are part of the plan'].forEach((l, i) => g.fillText(l, 40, 148 + i * 48));
  writeW = g.measureText(WRITE).width;
  if (q > 0) { g.save(); g.beginPath(); g.rect(0, 0, 40 + q * writeW, 683); g.clip(); g.fillText(WRITE, 40, 340); g.restore(); }
  pageTex[1].needsUpdate = true;
}
const pageToWorld = (cx, cy, out) => out.set((cx / 512 - 0.5) * 1.5, 0.06, (cy / 683 - 0.5) * 2.0).applyMatrix4(pages[1].matrixWorld);

/* highlighter */
const hlYellow = std(0xf2d43c, 0.45);
const highlighter = new THREE.Group();
put(highlighter, new THREE.Mesh(rbox(0.17, 0.13, 0.8, 0.05), hlYellow));
put(highlighter, new THREE.Mesh(rbox(0.175, 0.135, 0.18, 0.05), std(0x6b6a6e, 0.6)), 0, 0, 0.3, false, false);
put(highlighter, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.14), std(0xf7e95c, 0.4)), 0, 0, -0.45, true, false);
highlighter.position.set(-0.75, 0.245, 0.45); highlighter.rotation.y = 0.75;
notebook.add(highlighter);
scene.add(notebook);
const hlCap = new THREE.Group();
put(hlCap, new THREE.Mesh(rbox(0.2, 0.15, 0.3, 0.05), hlYellow));
put(hlCap, new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.26), hlYellow), 0, 0.09, 0.02);
hlCap.position.set(0.75, 0.075, 2.5); hlCap.rotation.y = -0.5;
scene.add(hlCap);

/* pen */
const pen = new THREE.Group();
const penInner = new THREE.Group();
put(penInner, new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 1.1, 20), std(0x2b2f4a, 0.35, 0.2)), 0, 0.68, 0);
put(penInner, new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.018, 0.13, 20), std(0xb8b2a6, 0.25, 0.8)), 0, 0.065, 0);
put(penInner, new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 10), std(0x2b2f4a, 0.35, 0.2)), 0, 1.23, 0);
put(penInner, new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.4, 0.03), std(0xc9c3b5, 0.25, 0.85)), 0, 1.0, 0.06);
pen.add(penInner);
scene.add(pen);
const penRestTip = new THREE.Vector3(3.55, 0.245, 0.35);
const penRestQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.12, 0, 1).normalize());
const penWriteQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.4, 0.85, 0.35).normalize());

/* phone */
const phone = new THREE.Group();
put(phone, new THREE.Mesh(rbox(0.75, 0.08, 1.55, 0.035, 3), std(0xc9b8a6, 0.6)), 0, 0.04, 0);
put(phone, new THREE.Mesh(rbox(0.32, 0.03, 0.34, 0.012, 2), std(0x2a2a2e, 0.4)), -0.15, 0.088, -0.52);
for (const [x, z] of [[-0.22, -0.6], [-0.08, -0.6], [-0.22, -0.45]]) put(phone, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16), std(0x0c0c0f, 0.15, 0.5)), x, 0.11, z, false, false);
phone.position.set(-0.45, 0, 2.2); phone.rotation.y = 0.35;
scene.add(phone);

/* loose papers */
function paperTex(k) {
  const c = canv(256, 362), g = c.getContext('2d');
  g.fillStyle = '#f6f3ec'; g.fillRect(0, 0, 256, 362);
  g.fillStyle = 'rgba(60,60,70,.35)'; g.fillRect(24, 26, 120 + k * 20, 12);
  for (let y = 62; y < 330; y += 18) { g.fillStyle = 'rgba(70,70,80,.16)'; g.fillRect(24, y, rr(150, 208), 6); }
  if (k === 1) { g.fillStyle = 'rgba(244,214,70,.5)'; g.fillRect(22, 132, 170, 12); }
  return ctex(c);
}
const paperPlain = std(0xf3efe7, 0.95);
[[5.1, 1.55, 0.25], [5.35, 1.75, -0.12], [4.95, 1.85, 0.5]].forEach(([x, z, r], i) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.006, 2.1), [paperPlain, paperPlain, new THREE.MeshStandardMaterial({ map: paperTex(i), roughness: 0.95 }), paperPlain, paperPlain, paperPlain]);
  m.rotation.y = r; put(scene, m, x, 0.003 + i * 0.008, z, true, false);
});

/* headphones */
const hp = new THREE.Group();
const hpDark = std(0x34323a, 0.5), hpCush = std(0x24232a, 0.85), hpAcc = std(0x8a7a68, 0.35, 0.6);
const band = put(hp, new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.065, 12, 48, Math.PI), hpDark), 0, 0.1, 0);
band.rotation.x = -Math.PI / 2;
const pad = put(hp, new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 8, 40, Math.PI * 0.7), hpCush), 0, 0.1, 0);
pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.PI * 0.15;
for (const s of [-1, 1]) {
  put(hp, new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.2, 32), hpDark), s * 0.78, 0.2, 0.05);
  put(hp, new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.09, 12, 32), hpCush), s * 0.78, 0.09, 0.05).rotation.x = Math.PI / 2;
  put(hp, new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32), hpAcc), s * 0.78, 0.305, 0.05, false, false);
}
hp.position.set(-4.3, 0, 1.4); hp.rotation.y = 0.5;
scene.add(hp);

/* plant */
const plant = new THREE.Group();
const potProf = [[0, 0], [0.4, 0], [0.44, 0.04], [0.55, 0.85], [0.58, 0.88], [0.58, 0.92], [0.52, 0.92], [0.5, 0.8], [0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y));
put(plant, new THREE.Mesh(new THREE.LatheGeometry(potProf, 40), std(0xb7735a, 0.85)));
put(plant, new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), std(0x3a2a1f, 1)), 0, 0.82, 0, false, true).rotation.x = -Math.PI / 2;
const leafShape = new THREE.Shape();
leafShape.moveTo(0, 0); leafShape.bezierCurveTo(0.24, 0.12, 0.26, 0.46, 0, 0.72); leafShape.bezierCurveTo(-0.26, 0.46, -0.24, 0.12, 0, 0);
const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 16 });
const leafMats = [0x5d7a4c, 0x6c8a58, 0x51703f, 0x7a9564].map((c) => std(c, 0.65));
const stemMat = std(0x5d7a4c, 0.7);
for (let i = 0; i < 12; i++) {
  const yaw = i * 2.399, pitch = rr(0.35, 1.05), L = rr(0.35, 0.75);
  const g = new THREE.Group();
  g.position.set(Math.cos(yaw) * 0.08, 0.82, Math.sin(yaw) * 0.08);
  g.rotation.y = -yaw; g.rotation.z = -pitch;
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, L, 6), stemMat), 0, L / 2, 0, true, false);
  const leaf = put(g, new THREE.Mesh(leafGeo, leafMats[i % 4]), 0, L - 0.02, 0, true, false);
  leaf.scale.setScalar(rr(0.8, 1.15));
  leaf.rotation.set(rr(-0.7, -0.3), rr(-0.4, 0.4), 0);
  const gg = new THREE.Group(); gg.rotation.order = 'YXZ'; gg.add(g); plant.add(gg);
  g.rotation.order = 'YZX';
}
plant.position.set(-5.9, 0, -1.6);
scene.add(plant);

/* lamp */
const lamp = new THREE.Group();
lamp.position.set(-4.4, 0, -2.6);
const enamel = std(0x2f4a3f, 0.4, 0.2), brass = std(0xb08d57, 0.3, 0.8);
put(lamp, new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.14, 40), enamel), 0, 0.07, 0);
const strut = (a, b, r, mat) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = put(lamp, new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), mat), ...A.clone().add(B).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
};
const J0 = [0, 0.14, 0], J1 = [0.45, 2.7, 0.45], J2 = [1.55, 3.6, 1.45];
strut(J0, J1, 0.045, brass); strut(J1, J2, 0.04, brass);
for (const j of [J0, J1, J2]) put(lamp, new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 10), enamel), ...j);
const shade = new THREE.Group();
shade.position.set(...J2);
const shadeProf = [[0.14, 0.18], [0.2, 0.1], [0.36, -0.2], [0.5, -0.42]].map(([x, y]) => new THREE.Vector2(x, y));
put(shade, new THREE.Mesh(new THREE.LatheGeometry(shadeProf, 40), new THREE.MeshStandardMaterial({ color: 0x2f4a3f, roughness: 0.4, metalness: 0.2 })));
const shadeIn = new THREE.MeshStandardMaterial({ color: 0xf6e6c8, roughness: 0.7, side: THREE.BackSide, emissive: 0xffb060, emissiveIntensity: 0.8 });
shade.add(new THREE.Mesh(new THREE.LatheGeometry(shadeProf, 40), shadeIn));
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false });
put(shade, new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), bulbMat), 0, -0.12, 0, false, false);
lamp.add(shade);
scene.add(lamp);
lamp.updateMatrixWorld(true);
const lampPos = new THREE.Vector3(...J2).add(new THREE.Vector3(0, -0.15, 0)).applyMatrix4(lamp.matrixWorld);
const lampTarget = new THREE.Vector3(-1.9, 0, 0.6);
shade.lookAt(lampTarget);
shade.rotateX(-Math.PI / 2);
const spot = new THREE.SpotLight(0xffb468, 60, 0, 0.8, 0.85, 2);
spot.position.copy(lampPos); spot.target.position.copy(lampTarget);
spot.castShadow = true; spot.shadow.mapSize.set(lowPower ? 512 : 2048, lowPower ? 512 : 2048); spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.04;
spot.shadow.camera.near = 1; spot.shadow.camera.far = 12;
scene.add(spot, spot.target);
const glow = new THREE.PointLight(0xffa858, 3, 0, 2);
glow.position.copy(lampPos).add(new THREE.Vector3(0, 0.4, 0));
scene.add(glow);

/* books */
function coverTex(col) {
  const c = canv(256, 256), g = c.getContext('2d');
  g.fillStyle = col; g.fillRect(0, 0, 256, 256);
  const rg = g.createRadialGradient(128, 128, 60, 128, 128, 190); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,240,220,${rr(0.04, 0.1)})`; g.fillRect(rnd() * 256, rnd() * 256, rr(2, 14), rr(1, 3)); }
  g.fillStyle = 'rgba(214,180,110,.75)'; g.fillRect(0, 40, 256, 8); g.fillRect(0, 208, 256, 8);
  return ctex(c);
}
const books = new THREE.Group();
function hardback(w, t, d, col, bookmark) {
  const b = new THREE.Group(), cm = new THREE.MeshStandardMaterial({ map: coverTex(col), roughness: 0.75 });
  put(b, new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d - 0.004), cm), 0, 0.025, -0.002);
  put(b, new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d - 0.004), cm), 0, t - 0.025, -0.002);
  put(b, new THREE.Mesh(new THREE.BoxGeometry(w - 0.004, t - 0.004, 0.06), cm), 0, t / 2, d / 2 - 0.03);
  put(b, new THREE.Mesh(new THREE.BoxGeometry(w - 0.09, t - 0.106, d - 0.1), pageEdge), 0, t / 2, -0.01, false, true);
  if (bookmark) put(b, new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.5), std(0x8f2f35, 0.6)), w * 0.2, t * 0.55, -d / 2 - 0.12, true, false);
  return b;
}
function paperback(w, t, d, col) {
  const cm = new THREE.MeshStandardMaterial({ map: coverTex(col), roughness: 0.8 });
  return new THREE.Mesh(new THREE.BoxGeometry(w, t, d), [pageEdge, pageEdge, cm, cm, cm, pageEdge]);
}
let by = 0;
const b1 = hardback(2.4, 0.34, 1.7, '#6b3b33', false); b1.rotation.y = 0.05; b1.position.y = by; books.add(b1); by += 0.34;
const b2 = paperback(1.9, 0.22, 1.3, '#56677c'); b2.rotation.y = -0.14; put(books, b2, 0.05, by + 0.11, 0.05); by += 0.22;
const b3 = hardback(2.1, 0.3, 1.5, '#7d6a4a', true); b3.rotation.y = 0.2; b3.position.set(-0.05, by, -0.02); books.add(b3);
books.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
books.position.set(-1.8, 0, -2.55);
scene.add(books);

/* clock */
const clk = new THREE.Group();
const clkC = canv(256, 256);
{
  const g = clkC.getContext('2d');
  g.fillStyle = '#f6efe2'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#3a3036';
  for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillRect(-4, -118, 8, i % 3 ? 16 : 28); g.restore(); }
}
const clkFace = new THREE.MeshStandardMaterial({ map: ctex(clkC), roughness: 0.6 });
const clkBodyMat = std(0xc98f6e, 0.5);
const clkBody = put(clk, new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 40), [clkBodyMat, clkFace, clkBodyMat]), 0, 0.58, 0);
clkBody.rotation.x = Math.PI / 2;
clkFace.map.center.set(0.5, 0.5);
put(clk, new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 10, 40), brass), 0, 0.58, 0.15);
const handGeo = (w, l) => { const g = new THREE.BoxGeometry(w, l, 0.012); g.translate(0, l / 2 - 0.04, 0); return g; };
const hHand = put(clk, new THREE.Mesh(handGeo(0.045, 0.24), inkMat), 0, 0.58, 0.162, false, false);
const mHand = put(clk, new THREE.Mesh(handGeo(0.035, 0.34), inkMat), 0, 0.58, 0.178, false, false);
const sHand = put(clk, new THREE.Mesh(handGeo(0.018, 0.36), std(0xc0504a, 0.5)), 0, 0.58, 0.192, false, false);
for (const s of [-1, 1]) put(clk, new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12), brass), s * 0.28, 0.05, 0);
clk.position.set(6.2, 0, -2.3); clk.rotation.y = -0.45;
scene.add(clk);

/* calendar focus tracker */
const calendar = new THREE.Group();
const calC = canv(512, 352);
function drawCal() {
  const g = calC.getContext('2d');
  g.fillStyle = '#f7f0e4'; g.fillRect(0, 0, 512, 352);
  g.fillStyle = '#4a372c'; g.font = UI(800, 30); g.fillText('your year in focus', 28, 60);
  const pal = ['#e6dfd1', '#cfe3c6', '#a9d19c', '#7fb873', '#558f4d'];
  let s2 = 5;
  for (let c = 0; c < 26; c++) for (let r = 0; r < 7; r++) {
    s2 = (s2 * 9301 + 49297) % 233280; const v = s2 / 233280;
    const lvl = c > 22 ? 0 : Math.min(4, Math.floor(v * 3.2 + (c / 26) * 1.6));
    g.fillStyle = pal[lvl]; g.beginPath(); g.roundRect(28 + c * 17.6, 92 + r * 26, 14, 21, 3); g.fill();
  }
  g.fillStyle = '#8a7666'; g.font = UI(600, 20); g.fillText('less', 28, 310);
  pal.forEach((p, i) => { g.fillStyle = p; g.fillRect(78 + i * 22, 294, 16, 16); });
  g.fillStyle = '#8a7666'; g.fillText('more', 192, 310);
  calTex.needsUpdate = true;
}
const calTex = ctex(calC);
const calBoard = std(0xe8dcc8, 0.8);
const ca = 0.42;
const front = put(calendar, new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.03), [calBoard, calBoard, calBoard, calBoard, new THREE.MeshStandardMaterial({ map: calTex, roughness: 0.85 }), calBoard]), 0, 1.0 - 0.55 * Math.cos(ca), 0.55 * Math.sin(ca));
front.rotation.x = -ca;
const back = put(calendar, new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.03), std(0x3a3560, 0.6)), 0, 1.0 - 0.55 * Math.cos(ca), -0.55 * Math.sin(ca) - 0.04);
back.rotation.x = ca;
for (let i = 0; i < 6; i++) put(calendar, new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16), brass), -0.6 + i * 0.24, 1.01, -0.02, false, false).rotation.y = Math.PI / 2;
calendar.position.set(4.6, 0, -2.75); calendar.rotation.y = -0.15;
scene.add(calendar);

/* mousepad, mouse, cable */
put(scene, new THREE.Mesh(rbox(2.2, 0.03, 1.8, 0.012, 2), std(0x4b4743, 0.95)), 4.85, 0.015, -0.9, false, true);
const mouse = put(scene, new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), std(0xe8e2d8, 0.4)), 4.9, 0.03, -0.8);
mouse.scale.set(0.34, 0.2, 0.56); mouse.rotation.y = -0.2;
const cable = new THREE.CatmullRomCurve3([[0.02, 0.08, -1.75], [-0.25, 0.035, -1.95], [-0.42, 0.035, -2.6], [-0.3, 0.035, -3.2], [-0.25, 0.02, -3.42], [-0.28, -0.25, -3.6], [-0.3, -2.5, -3.62]].map((p) => new THREE.Vector3(...p)));
put(scene, new THREE.Mesh(new THREE.TubeGeometry(cable, 120, 0.035, 8), std(0xe9e4dc, 0.5)), 0, 0, 0, true, true);
put(scene, new THREE.Mesh(rbox(0.14, 0.08, 0.2, 0.02, 2), std(0xe9e4dc, 0.5)), 0.03, 0.08, -1.7);

/* laptop screen */
const roomC = canv(880, 800);
function drawRoom() {
  const g = roomC.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 800); bg.addColorStop(0, '#1c2147'); bg.addColorStop(1, '#2a2756'); g.fillStyle = bg; g.fillRect(0, 0, 880, 800);
  const sk = g.createLinearGradient(0, 60, 0, 540); sk.addColorStop(0, '#202860'); sk.addColorStop(1, '#3d3a78'); g.fillStyle = sk; g.fillRect(60, 60, 760, 480);
  let s2 = 3;
  const r2 = () => { s2 = (s2 * 9301 + 49297) % 233280; return s2 / 233280; };
  for (let x = 60; x < 820; x += 70) {
    const h = 120 + r2() * 260; g.fillStyle = '#171a3a'; g.fillRect(x, 540 - h, 62, h);
    for (let y = 540 - h + 14; y < 530; y += 26) for (let c = 0; c < 3; c++) if (r2() < 0.35) { g.fillStyle = r2() < 0.5 ? '#ffb870' : '#ffd79a'; g.fillRect(x + 8 + c * 18, y, 9, 12); }
  }
  g.strokeStyle = 'rgba(180,190,255,.22)'; g.lineWidth = 2;
  for (let i = 0; i < 90; i++) { const x = 60 + r2() * 760, y = 60 + r2() * 460; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 26); g.stroke(); }
  g.strokeStyle = '#11132b'; g.lineWidth = 14; g.strokeRect(60, 60, 760, 480); g.beginPath(); g.moveTo(440, 60); g.lineTo(440, 540); g.stroke();
  for (let i = 0; i < 14; i++) { const x = 90 + i * 52, y = 78 + Math.sin(i * 0.9) * 10; g.fillStyle = 'rgba(255,200,120,.25)'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = '#ffd38a'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  g.fillStyle = '#161730'; g.fillRect(0, 580, 880, 220);
  const lg = g.createRadialGradient(770, 560, 10, 770, 560, 300); lg.addColorStop(0, 'rgba(255,180,100,.55)'); lg.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = lg; g.fillRect(400, 260, 480, 540);
  g.fillStyle = '#f3c27e'; g.beginPath(); g.moveTo(740, 470); g.lineTo(800, 470); g.lineTo(820, 530); g.lineTo(720, 530); g.fill();
  g.fillStyle = '#2c2a4e'; g.fillRect(766, 530, 8, 50);
  [['#7a4a52', 70], ['#4f5a7a', 56], ['#8a6a4a', 64]].forEach(([c, w], i) => { g.fillStyle = c; g.fillRect(40 + i * 4, 556 - i * 22, w * 2, 22); });
  g.fillStyle = '#2b2c55'; g.beginPath(); g.ellipse(300, 566, 52, 26, 0, 0, 7); g.fill(); g.beginPath(); g.arc(258, 540, 22, 0, 7); g.fill();
  g.beginPath(); g.moveTo(242, 528); g.lineTo(246, 508); g.lineTo(256, 522); g.moveTo(262, 522); g.lineTo(272, 508); g.lineTo(274, 528); g.fill();
}
function sidebar(g) {
  g.fillStyle = '#2b2d50'; g.fillRect(880, 0, 400, 800);
  g.fillStyle = '#e8e4f0'; g.font = UI(800, 24); g.fillText('to do', 912, 70);
  g.fillStyle = '#9ccf9a'; g.fillRect(912, 86, 336, 4);
  [['english essay', '3 of 8 done', 0.38], ['maths hw', '0 of 4 done', 0], ['read ch. 4', 'today', 0]].forEach(([t, s, p], i) => {
    const y = 124 + i * 120;
    g.strokeStyle = '#e8e4f0'; g.lineWidth = 3; g.beginPath(); g.roundRect(912, y, 336, 96, 14); g.stroke();
    g.fillStyle = '#fff'; g.font = UI(800, 22); g.fillText(t, 932, y + 36);
    g.fillStyle = '#b9b3cc'; g.font = UI(600, 17); g.fillText(s, 932, y + 62);
    g.fillStyle = '#44466a'; g.fillRect(932, y + 74, 296, 8); g.fillStyle = '#9ccf9a'; g.fillRect(932, y + 74, 296 * p, 8);
  });
}
function fmt(sec) { sec = Math.max(0, sec); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }
function drawTimer(sec, dim) {
  const g = sg;
  g.drawImage(roomC, 0, 0);
  if (dim > 0) { g.fillStyle = `rgba(8,10,28,${dim})`; g.fillRect(0, 0, 880, 800); }
  sidebar(g);
  g.fillStyle = 'rgba(26,28,56,.84)'; g.beginPath(); g.roundRect(250, 120, 380, 540, 26); g.fill();
  g.textAlign = 'center';
  g.fillStyle = '#cfc8e0'; g.font = 'italic 400 20px Nunito, sans-serif'; g.fillText('small steps, steady hands.', 440, 168);
  g.fillStyle = '#fff'; g.font = UI(800, 26); g.fillText('focus · round 1 of 4', 440, 212);
  g.strokeStyle = '#24243a'; g.lineWidth = 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(525, 285); g.lineTo(560, 250); g.stroke();
  g.fillStyle = '#24243a'; g.beginPath(); g.arc(440, 370, 118, 0, 7); g.fill();
  g.fillStyle = '#e7c49b'; g.beginPath(); g.arc(440, 370, 94, 0, 7); g.fill();
  g.strokeStyle = '#9ccf9a'; g.lineWidth = 7; g.beginPath(); g.arc(440, 370, 106, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - sec / 1500)); g.stroke();
  g.strokeStyle = '#4a3a30'; g.lineWidth = 4; g.beginPath(); g.moveTo(380, 372); g.quadraticCurveTo(440, 362, 500, 372); g.stroke();
  g.fillStyle = '#4a3020'; g.beginPath(); g.ellipse(440, 370, 12, 16, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = UI(800, 68); g.fillText(fmt(sec), 440, 560);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.roundRect(355, 584, 170, 34, 10); g.stroke(); g.setLineDash([]);
  g.font = UI(600, 18); g.fillText('pomodoro · 25 / 5', 440, 607);
  g.textAlign = 'left';
}
function drawPick() {
  const g = sg;
  g.drawImage(roomC, 0, 0); sidebar(g);
  g.fillStyle = 'rgba(26,28,56,.86)'; g.beginPath(); g.roundRect(230, 150, 420, 480, 26); g.fill();
  g.fillStyle = '#fff'; g.font = UI(800, 30); g.textAlign = 'center'; g.fillText('pick a task', 440, 210); g.textAlign = 'left';
  ['english essay', 'maths hw', 'read ch. 4'].forEach((t, i) => {
    const y = 250 + i * 86;
    g.fillStyle = i === 0 ? 'rgba(156,207,154,.3)' : 'rgba(255,255,255,.06)'; g.beginPath(); g.roundRect(270, y, 340, 66, 14); g.fill();
    if (i === 0) { g.strokeStyle = '#9ccf9a'; g.lineWidth = 3; g.stroke(); }
    g.fillStyle = '#fff'; g.font = UI(700, 24); g.fillText(t, 298, y + 42);
  });
  g.fillStyle = '#e7c49b'; g.beginPath(); g.roundRect(330, 540, 220, 56, 28); g.fill();
  g.fillStyle = '#2b2d50'; g.font = UI(800, 22); g.textAlign = 'center'; g.fillText('start focus', 440, 576); g.textAlign = 'left';
}
function drawBlock(toast, pill) {
  const g = sg;
  g.fillStyle = '#fdeeee'; g.fillRect(0, 0, 1280, 800);
  g.fillStyle = '#f2dcdc'; g.fillRect(0, 0, 1280, 60);
  ['#e9a4a4', '#efc98f', '#a9d3a0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(34 + i * 30, 30, 9, 0, 7); g.fill(); });
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(220, 14, 640, 32, 16); g.fill();
  g.shadowColor = 'rgba(200,120,140,.25)'; g.shadowBlur = 40; g.shadowOffsetY = 12;
  g.fillStyle = '#fff8f8'; g.beginPath(); g.roundRect(380, 150, 520, 540, 32); g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = '#f2b4c2'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(696, 222); g.lineTo(724, 196); g.stroke();
  g.fillStyle = '#f2b4c2'; g.beginPath(); g.arc(640, 275, 80, 0, 7); g.fill();
  g.fillStyle = '#e48fa5'; g.beginPath(); g.arc(640, 275, 64, 0, 7); g.fill();
  g.fillStyle = '#fdf6ee'; g.beginPath(); g.ellipse(652, 292, 44, 26, 0, 0, 7); g.fill();
  g.beginPath(); g.arc(612, 284, 21, 0, 7); g.fill();
  g.beginPath(); g.moveTo(596, 276); g.lineTo(598, 256); g.lineTo(610, 266); g.moveTo(614, 264); g.lineTo(626, 256); g.lineTo(628, 276); g.fill();
  g.strokeStyle = '#8a5a60'; g.lineWidth = 2.5; g.beginPath(); g.arc(604, 286, 5, 0.2, 2.9); g.stroke(); g.beginPath(); g.arc(620, 286, 5, 0.2, 2.9); g.stroke();
  g.fillStyle = '#fff'; g.font = UI(800, 26); g.fillText('z', 676, 236); g.font = UI(800, 18); g.fillText('z', 694, 218);
  g.textAlign = 'center';
  g.fillStyle = '#3a2e30'; g.font = UI(800, 29); g.fillText('capumi is blocking this site right now.', 640, 410);
  g.fillStyle = '#8a7676'; g.font = UI(600, 20); g.fillText('focus ends at 15:30.', 640, 446);
  g.fillStyle = '#ecdada'; g.fillRect(460, 478, 360, 2);
  g.fillStyle = '#5f5050'; g.font = 'italic 400 21px Nunito, sans-serif'; g.fillText('whatever you do, work at it with all your heart.', 640, 530);
  g.fillStyle = '#9a8686'; g.font = UI(600, 18); g.fillText('colossians 3:23', 640, 566);
  if (pill) { g.fillStyle = '#3a2e30'; g.beginPath(); g.roundRect(530, 92, 220, 38, 19); g.fill(); g.fillStyle = '#fff'; g.font = UI(700, 17); g.fillText('focus · 18:42 left', 640, 117); }
  g.textAlign = 'left';
  if (toast) {
    g.fillStyle = '#2b2d50'; g.beginPath(); g.roundRect(860, 690, 390, 80, 16); g.fill();
    g.fillStyle = '#9ccf9a'; g.beginPath(); g.arc(898, 730, 10, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = UI(800, 21); g.fillText('capumi is back', 922, 724);
    g.fillStyle = '#cfc8e0'; g.font = UI(600, 17); g.fillText('the block is still on.', 922, 750);
  }
}
function drawTaskMgr(pressed) {
  const g = sg;
  drawBlock(false, false);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 1280, 800);
  g.fillStyle = '#202124'; g.beginPath(); g.roundRect(200, 100, 880, 580, 14); g.fill();
  g.fillStyle = '#e6e6e6'; g.font = UI(700, 20); g.fillText('task manager', 236, 146);
  g.fillStyle = '#9a9a9a'; g.font = UI(600, 17); g.fillText('name', 236, 214); g.fillText('cpu', 780, 214); g.fillText('memory', 900, 214);
  g.fillStyle = '#333'; g.fillRect(220, 228, 840, 2);
  [['capumi', '0.4%', '84 mb', '#f2b4c2'], ['browser', '2.1%', '612 mb', '#7fa6d9'], ['music player', '0.8%', '140 mb', '#9ccf9a'], ['file explorer', '0.1%', '58 mb', '#e7c49b'], ['settings', '0%', '32 mb', '#b9b3cc']].forEach(([n, c, m, col], i) => {
    const y = 244 + i * 64;
    if (i === 0) { g.fillStyle = '#3a3d5c'; g.fillRect(220, y, 840, 56); }
    g.fillStyle = col; g.beginPath(); g.roundRect(236, y + 16, 24, 24, 6); g.fill();
    g.fillStyle = '#eee'; g.font = UI(600, 20); g.fillText(n, 280, y + 36); g.fillText(c, 780, y + 36); g.fillText(m, 900, y + 36);
  });
  g.fillStyle = pressed ? '#c9545a' : '#3a3a3e'; g.beginPath(); g.roundRect(880, 120, 160, 44, 10); g.fill();
  g.fillStyle = '#fff'; g.font = UI(700, 18); g.textAlign = 'center'; g.fillText('end task', 960, 149); g.textAlign = 'left';
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(980, 150); g.lineTo(980, 184); g.lineTo(989, 176); g.lineTo(996, 192); g.lineTo(1002, 189); g.lineTo(995, 173); g.lineTo(1007, 173); g.closePath(); g.fill(); g.stroke();
}
function drawDesktop() {
  const g = sg;
  const bg = g.createLinearGradient(0, 0, 1280, 800); bg.addColorStop(0, '#1d2347'); bg.addColorStop(1, '#3a2f5c'); g.fillStyle = bg; g.fillRect(0, 0, 1280, 800);
  g.fillStyle = 'rgba(18,18,32,.85)'; g.fillRect(0, 748, 1280, 52);
  ['#7fa6d9', '#e7c49b', '#9ccf9a', '#b9b3cc'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.roundRect(560 + i * 44, 760, 28, 28, 6); g.fill(); });
  g.fillStyle = '#2b2d50'; g.beginPath(); g.roundRect(860, 660, 390, 64, 16); g.fill();
  g.fillStyle = '#cfc8e0'; g.font = UI(700, 19); g.fillText('capumi was closed…', 892, 700);
}

/* camera timeline */
const KEYS = [
  // 0 hero: the cat mug on a sunny afternoon
  { A: { p: [-1.0, 1.35, 6.7], t: [-1.9, 1.05, 0.9], fd: 5.9 }, B: { p: [-1.25, 1.25, 6.1], t: [-1.9, 0.98, 0.9], fd: 5.3 }, ap: 0.0032, sx: -0.2, day: 1, heart: 0 },
  // 1 focus timer: the laptop screen
  { A: { p: [4.3, 4.2, 5.6], t: [1.7, 1.05, -2.4], fd: 9.0 }, B: { p: [3.6, 3.7, 4.6], t: [1.6, 1.1, -2.5], fd: 7.8 }, ap: 0.0022, sx: 0.16, day: 1, heart: 0 },
  // 2 blocks for real: the laptop from the other side
  { A: { p: [-0.4, 3.2, 4.6], t: [1.5, 1.1, -2.4], fd: 7.55 }, B: { p: [0.0, 2.9, 3.8], t: [1.55, 1.1, -2.45], fd: 6.68 }, ap: 0.0022, sx: -0.16, day: 0.85, heart: 0 },
  // 3 to-do list: notebook, pen and the sticky note
  { A: { p: [2.7, 3.4, 6.6], t: [2.2, 0.4, 0.6], fd: 6.2 }, B: { p: [2.4, 2.4, 4.4], t: [1.9, 0.7, -0.4], fd: 7.3 }, ap: 0.0026, sx: 0.18, day: 0.65, heart: 0 },
  // 4 a room for every mood: the window at sunset
  { A: { p: [0.9, 3.6, 11], t: [0.6, 3.2, -2.5], fd: 13.5 }, B: { p: [0.8, 3.5, 10], t: [0.6, 3.1, -2.5], fd: 12.5 }, ap: 0.0016, sx: -0.12, day: 0.35, heart: 0 },
  // 5 your year in focus: the desk calendar
  { A: { p: [5.4, 2.0, 1.6], t: [4.5, 0.55, -2.6], fd: 4.53 }, B: { p: [5.2, 1.7, 0.9], t: [4.5, 0.55, -2.6], fd: 3.75 }, ap: 0.0028, sx: 0.15, day: 0.12, heart: 0 },
  // 6 pay once: the steam curls into a heart
  { A: { p: [-0.9, 1.3, 5.6], t: [-1.9, 1.2, 0.9], fd: 4.8 }, B: { p: [-1.1, 2.3, 6.4], t: [-1.9, 1.5, 0.9], fd: 5.6 }, ap: 0.003, sx: -0.18, day: 0, heart: 1 },
  // 7 ending: the mug on a rainy night
  { A: { p: [-3.0, 1.6, 5.8], t: [-2.0, 0.78, 0.9], fd: 5.0 }, B: { p: [-2.75, 1.45, 5.2], t: [-1.95, 0.74, 0.9], fd: 4.4 }, ap: 0.0032, sx: -0.2, day: 0, heart: 0 },
];
let nodes = [];
let w = 1, h = 1, isPhone = false;
function buildStates() {
  isPhone = w / h < 1;
  const sc = isPhone ? Math.min(2.4, 1.05 / (w / h)) : 1;
  nodes = [];
  KEYS.forEach((k, i) => {
    const ph = isPhone && k.phone, src = ph ? k.phone : k;
    const conv = (S) => ph ? S : { p: S.p.map((v, j) => S.t[j] + (v - S.t[j]) * sc), t: S.t, fd: S.fd * sc };
    const sec = { up: (ph ? k.phone.up : k.up) || [0, 1, 0], ap: ph ? k.ap : k.ap / sc, sx: k.sx, day: k.day, heart: k.heart };
    nodes.push({ f: i - 0.2, S: conv(src.A), sec, i }, { f: i + 0.2, S: conv(src.B), sec, i });
  });
}
function sample(f) {
  let k = 0;
  while (k < nodes.length - 2 && f >= nodes[k + 1].f) k++;
  const a = nodes[k], b = nodes[k + 1];
  let t = clamp((f - a.f) / (b.f - a.f), 0, 1);
  if (a.i !== b.i) t = ss(0, 1, t);
  const L = (x, y) => x.map((v, j) => lerp(v, y[j], t));
  return { p: L(a.S.p, b.S.p), t: L(a.S.t, b.S.t), fd: lerp(a.S.fd, b.S.fd, t), up: L(a.sec.up, b.sec.up), ap: lerp(a.sec.ap, b.sec.ap, t), sx: lerp(a.sec.sx, b.sec.sx, t), day: lerp(a.sec.day, b.sec.day, t), heart: lerp(a.sec.heart, b.sec.heart, t) };
}
const sections = [...document.querySelectorAll('[data-k]')];
let centres = [];
function measure() { centres = sections.map((s) => s.offsetTop + s.offsetHeight / 2 - innerHeight / 2); }
new ResizeObserver(measure).observe(document.querySelector('main'));
function scrollF() {
  const y = scrollY, c = centres;
  if (y <= c[0]) return 0;
  for (let i = 0; i < c.length - 1; i++) if (y < c[i + 1]) return i + (y - c[i]) / (c[i + 1] - c[i]);
  return c.length - 1;
}

/* post */
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lowPower ? 4 : 2 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 6, aperture: 0.003, maxblur: 0.009 });
if (!lowPower) composer.addPass(bokeh);
bokeh.enabled = LEVELS[0].blur;
composer.addPass(new OutputPass());
const noDepth = [glass, rain, steam.pts, street.pts];
const bokehRender = bokeh.render.bind(bokeh);
bokeh.render = (...args) => { noDepth.forEach((o) => { o.visible = false; }); bokehRender(...args); noDepth.forEach((o) => { o.visible = true; }); };

function resize() {
  w = innerWidth; h = innerHeight;
  measure();
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const s = renderer.getDrawingBufferSize(new THREE.Vector2()).y * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  softMats.forEach((m) => { m.uniforms.uScale.value = s; });
  buildStates();
}
addEventListener('resize', resize);
resize();

function drawAll() { drawRoom(); drawLeft(); lastWrite = -1; drawRight(curPen); st1.draw(); st2.draw(); st3.draw(curTick); drawCal(); scrKey = ''; }
let curPen = 0, curTick = 0, scrKey = '';
drawAll();
document.fonts.ready.then(() => Promise.all([document.fonts.load(HAND), document.fonts.load(UI(800, 20)), document.fonts.load(UI(600, 20))])).then(drawAll);

/* loop */
const cNightSky = new THREE.Color(0x4a5590), cDaySky = new THREE.Color(0xfff1dd);
const cMoon = new THREE.Color(0x8a96ff), cSun = new THREE.Color(0xffd9a8);
const cSteamN = new THREE.Color(0xe6e4ff), cSteamD = new THREE.Color(0xffffff);
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vU = new THREE.Vector3(), tipW = new THREE.Vector3();
let cur = null, theme = 'night', time = 0, session = null;
const t0 = performance.now();
const clock3 = new THREE.Clock();

function updateScreen(f) {
  const idx = Math.round(f), lf = f - idx;
  const real = (performance.now() - t0) / 1000;
  let key;
  if (idx === 2) { const c = real % 9; key = c < 2.5 ? 'b' : c < 4 ? 'tm0' : c < 5 ? 'tm1' : c < 6.2 ? 'desk' : 'bt'; }
  else if (idx === 3 && lf < -0.08) { key = 'pick'; session = null; }
  else if (idx === 3) { if (session === null) session = real; key = 't3:' + Math.floor(real - session); }
  else key = 't:' + Math.floor(real);
  if (key === scrKey) return;
  scrKey = key;
  if (key === 'b') drawBlock(false, false);
  else if (key === 'bt') drawBlock(true, false);
  else if (key === 'bp') drawBlock(false, true);
  else if (key === 'tm0') drawTaskMgr(false);
  else if (key === 'tm1') drawTaskMgr(true);
  else if (key === 'desk') drawDesktop();
  else if (key === 'pick') drawPick();
  else if (key.startsWith('t3:')) { const e = Math.floor(real - session); drawTimer(1500 - e, Math.min(0.35, e * 0.06)); }
  else drawTimer(1498 - (Math.floor(real) % 1498), 0);
  scrTex.needsUpdate = true;
}

/* 60 frames a second while the page or the camera moves, 30 while it is still. */
let lastFrame = 0, busyUntil = 0, lastPen = -1;
const stayBusy = () => { busyUntil = performance.now() + 1200; };
addEventListener('scroll', stayBusy, { passive: true });
addEventListener('resize', stayBusy);

/* Drops a level when frames keep coming late while the page is scrolled. */
let late = 0, counted = 0, startedAt = 0;
function watchSpeed(now, gap) {
  if (!startedAt) startedAt = now;
  if (now - startedAt < 2500 || now > busyUntil || gap > 500) return;
  counted++;
  if (gap > 24) late++;
  if (counted < 45) return;
  if (late > 18 && level < LEVELS.length - 1) {
    level++;
    renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[level].ratio));
    bokeh.enabled = LEVELS[level].blur;
    resize();
  }
  late = 0; counted = 0;
}

function frame(ms) {
  if (document.body.classList.contains('no3d')) return;
  requestAnimationFrame(frame);
  const gap = ms - lastFrame;
  if (gap < (ms < busyUntil ? 1000 / 60 : 1000 / 30) - 3) return;
  lastFrame = ms;
  watchSpeed(ms, gap);
  const dt = Math.min(clock3.getDelta(), 0.05);
  time += dt * (reduce ? 0.35 : 1);
  const f = scrollF();
  const tgt = sample(f);
  if (!cur || reduce) cur = JSON.parse(JSON.stringify(tgt));
  else {
    const k = 1 - Math.pow(0.04, dt);
    for (const key of ['p', 't', 'up']) cur[key] = cur[key].map((v, i) => lerp(v, tgt[key][i], k));
    for (const key of ['fd', 'ap', 'sx', 'day', 'heart']) cur[key] = lerp(cur[key], tgt[key], k);
  }
  vB.fromArray(cur.t); vA.fromArray(cur.p);
  camera.position.copy(vA); camera.up.copy(vU.fromArray(cur.up).normalize()); camera.lookAt(vB);
  if (isPhone) camera.setViewOffset(w, h, 0, h * 0.17, w, h);
  else camera.setViewOffset(w, h, w * cur.sx, 0, w, h);
  bokeh.uniforms.focus.value = cur.fd;
  bokeh.uniforms.aperture.value = cur.ap;
  bokeh.uniforms.maxblur.value = 0.009;

  const d = cur.day, n = 1 - d;
  skyMat.uniforms.uDay.value = d; skyMat.uniforms.uTime.value = time;
  scene.background.setRGB(lerp(0.01, 0.5, d), lerp(0.012, 0.6, d), lerp(0.035, 0.8, d));
  scene.environmentIntensity = lerp(0.14, 0.55, d);
  hemi.color.lerpColors(cNightSky, cDaySky, d); hemi.intensity = lerp(0.35, 1.0, d);
  sun.color.lerpColors(cMoon, cSun, d); sun.intensity = lerp(0.35, 2.6, d);
  spot.intensity = lerp(70, 6, d); glow.intensity = lerp(4, 0.4, d);
  shadeIn.emissiveIntensity = lerp(0.9, 0.12, d);
  bulbMat.color.setScalar(lerp(1, 0.75, d)).multiply(new THREE.Color(0xffe2b0));
  bulbMatF.color.set(0xffc77a).multiplyScalar(lerp(1.3, 0.55, d));
  cityMats.forEach((m) => { m.emissiveIntensity = lerp(1.3, 0.03, d); });
  street.mat.uniforms.uMul.value = n;
  steam.mat.uniforms.uMul.value = 1;
  glassMat.uniforms.uTime.value = time; glassMat.uniforms.uRain.value = n;
  rainMat.opacity = 0.3 * n; rain.visible = n > 0.02;
  const want = d > 0.5 ? 'day' : 'night';
  if (want !== theme) { theme = want; document.body.dataset.theme = theme; }

  if (rain.visible) {
    for (let i = 0; i < RAIN; i++) {
      const s = rainSeed[i], y = 8.5 - ((s[1] + time * 7 * s[3]) % 9);
      rainPos.set([s[0], y, s[2], s[0] - 0.04, y - 0.45, s[2]], i * 6);
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  const hm = cur.heart, sc = new THREE.Color().lerpColors(cSteamN, cSteamD, d);
  for (let i = 0; i < 90; i++) {
    const s = steamSeeds[i], life = (time * 0.12 + s) % 1;
    const rx = Math.sin(life * 4 + s * 6.28 + time * 0.4) * 0.07 * (0.3 + life);
    const ry = life * 1.1;
    const rz = Math.cos(life * 3.5 + s * 9) * 0.05 * life;
    const a = (i / 90) * Math.PI * 2 + time * 0.08;
    const hx = 16 * Math.sin(a) ** 3, hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    const wob = Math.sin(time * 0.9 + s * 20) * 0.012;
    steam.pos[i * 3] = MUGTOP.x + lerp(rx, hx * 0.038 + wob, hm);
    steam.pos[i * 3 + 1] = MUGTOP.y + lerp(ry, 1.25 + hy * 0.038 + wob, hm);
    steam.pos[i * 3 + 2] = MUGTOP.z + lerp(rz, 0, hm);
    steam.a[i] = lerp(Math.sin(life * Math.PI) * 0.2, 0.42, hm);
    steam.s[i] = lerp(0.08 + life * 0.22, 0.13, hm);
    steam.col.set([sc.r, sc.g, sc.b], i * 3);
  }
  for (const k of ['position', 'aAlpha', 'aSize', 'color']) steam.geo.attributes[k].needsUpdate = true;

  curPen = clamp((f - 2.72) / 0.42, 0, 1);
  drawRight(curPen);
  notebook.updateMatrixWorld(true);
  const wgt = ss(0, 0.06, curPen) * (1 - ss(0.94, 1, curPen));
  pageToWorld(40 + curPen * writeW, 334, tipW);
  tipW.y += Math.abs(Math.sin(curPen * 90)) * 0.015;
  pen.position.lerpVectors(penRestTip, tipW, wgt);
  pen.quaternion.slerpQuaternions(penRestQ, penWriteQ, wgt);
  if (curPen !== lastPen) { lastPen = curPen; renderer.shadowMap.needsUpdate = true; }

  const tick = clamp((f - 3.0) / 0.2, 0, 1);
  if (Math.abs(tick - curTick) > 0.02 || (tick !== curTick && (tick === 0 || tick === 1))) { curTick = tick; st3.draw(tick); }

  updateScreen(f);
  const now = new Date(), secs = now.getSeconds() + now.getMilliseconds() / 1000, mins = now.getMinutes() + secs / 60, hrs = (now.getHours() % 12) + mins / 60;
  hHand.rotation.z = -hrs / 12 * Math.PI * 2; mHand.rotation.z = -mins / 60 * Math.PI * 2; sHand.rotation.z = -Math.floor(secs) / 60 * Math.PI * 2;

  composer.render(dt);
  if (!canvas.classList.contains('on')) canvas.classList.add('on');
}
requestAnimationFrame(frame);

