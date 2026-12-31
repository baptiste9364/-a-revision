// Dessine l'image de la vidéo à l'instant t. Tout dépend uniquement de t : le rendu peut se faire en parallèle.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LARG, LONG_BLANCHE, LONG_NOIRE, HAUT_NOIRE, estNoire, rang } from './clavier.js';
import { Main } from './mains.js';
import { ambiance, piste } from './matieres.js';
import { THEMES } from './themes.js';

const L = 1080, H = 1920, Y_CLAVIER = 1090, H3D = H - Y_CLAVIER + 40, Y3D = H - H3D, HAUT_COULOIR = 330;
const BOULE = { x: 540, y: 520, r: 200, t: 560 }; // centre, rayon à l'écran, côté du rendu
const APPROCHE = 2.3; // secondes de notes visibles au-dessus du clavier
const toile = document.getElementById('sortie'), g = toile.getContext('2d');
let P, C, rendu, scene, camera, touches = {}, mains = {}, xDe, xEcran, largBlanche, fond, grain, parTouche = {}, lampes = [], colonnes = {}, gobo, sol, boule, taches, halo, sHalo;
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const alea = (a, b = 0) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };

// Position dans la mesure, en temps ; continue même entre deux étapes de la leçon.
function temps(t) {
  let n = 0;
  for (const s of P.sections) { const v = P.bpm * s.vitesse / 60; if (t < s.t0) return n - (s.t0 - t) * v; if (t < s.t1 + 1e-6) return n + (t - s.t0) * v; n += Math.round((s.t1 - s.t0) * v) + 4; }
  const s = P.sections.at(-1); return n + (t - s.t1) * P.bpm / 60;
}
const pouls = t => { const b = temps(t); return Math.exp(-4 * (b - Math.floor(b))); };

export async function init(projet) {
  P = projet; C = THEMES[P.decor] || THEMES.disco;
  await Promise.all([document.fonts.load(`80px ${C.titre}`), document.fonts.load('600 40px Outfit'), document.fonts.load('800 40px Outfit')]);
  const r0 = Math.floor(rang(P.etendue[0])), r1 = Math.ceil(rang(P.etendue[1])), milieu = (r0 + r1 + 1) / 2, nb = r1 - r0 + 1;
  xDe = r => (r + 0.5 - milieu) * LARG; xDe.touche = p => xDe(rang(p));
  rendu = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  rendu.setSize(L, H3D, false); rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 0.92;
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(rendu); scene.environment = pm.fromScene(ambiance(C), 0.02).texture; scene.environmentIntensity = 0.30;

  // Caméra au-dessus du pianiste ; cadrée pour que l'arrière des touches remplisse exactement la largeur.
  const incl = 0.90, dist = 0.95, W = nb * LARG;
  camera = new THREE.PerspectiveCamera(10, L / H3D, 0.05, 8);
  camera.position.set(0, Math.sin(incl) * dist, Math.cos(incl) * dist); camera.lookAt(0, 0, 0);
  camera.fov = 2 * Math.atan(W / (L / H3D) / 2 / dist) * 180 / Math.PI;
  camera.setViewOffset(L, H3D, 0, H3D / 2 - 40, L, H3D); // z = 0 tombe à Y_CLAVIER
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  xEcran = x => L / 2 + x / W * L; largBlanche = L / nb;

  // Lumière principale chaude, deux contre-jours colorés, et les éclats de la boule projetés sur tout le piano.
  const cle = new THREE.DirectionalLight('#ffeedd', 2.1); cle.position.set(-0.30, 0.9, 0.10); cle.castShadow = true;
  Object.assign(cle.shadow.camera, { left: -W * 0.75, right: W * 0.75, top: 0.5, bottom: -0.5, near: 0.1, far: 2 }); cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.002; cle.shadow.radius = 6; scene.add(cle);
  for (const [c, k, x, y, z] of [[C.D.base, 1.0, 0.95, 0.16, -0.35], [C.ombre, 2.6, -0.95, 0.18, -0.30], ['#8f6bff', 0.35, 0, 0.4, 1]]) { const d = new THREE.DirectionalLight(c, k); d.position.set(x, y, z); scene.add(d); }
  if (C.boule) {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.SpotLight('#ffffff', 5.0, 0, 0.62, 0.35, 2); s.position.set(0, 0.85, -0.12); s.target.position.set(0, 0, 0.17); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.002; s.shadow.camera.near = 0.2; s.map = tx; scene.add(s, s.target); gobo = { c, x: c.getContext('2d'), tx };
  }
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight('#fff', 0, 0.30, 1.6); scene.add(l); lampes.push(l); }

  const mb = new THREE.MeshPhysicalMaterial({ color: '#8f8698', roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08 });
  const mn = new THREE.MeshPhysicalMaterial({ color: '#08070c', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });
  const gb = new RoundedBoxGeometry(LARG - 0.0009, 0.020, LONG_BLANCHE, 3, 0.0013), gn = new RoundedBoxGeometry(0.0125, 0.020, LONG_NOIRE, 4, 0.0026);
  for (let p = 21; p <= 108; p++) {
    const r = rang(p); if (r < r0 - 4 || r > r1 + 4) continue;
    const N = estNoire(p), pivot = new THREE.Group(); pivot.position.set(xDe(r), 0, -0.09);
    const m = new THREE.Mesh(N ? gn : gb, (N ? mn : mb).clone()); m.position.set(0, N ? HAUT_NOIRE - 0.010 : -0.010, 0.09 + (N ? LONG_NOIRE : LONG_BLANCHE) / 2);
    m.castShadow = N; m.receiveShadow = true; pivot.add(m); scene.add(pivot); touches[p] = { pivot, m, N, base: m.material.color.clone() };
  }
  const cache = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.012), new THREE.MeshBasicMaterial({ color: '#060309' })); cache.rotation.x = -Math.PI / 2; cache.position.set(0, -0.004, -0.0062); scene.add(cache);
  const laque = new THREE.MeshPhysicalMaterial({ color: '#07050b', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 });
  const devant = new THREE.Mesh(new RoundedBoxGeometry(3, 0.034, 0.034, 4, 0.006), laque); devant.position.set(0, -0.025, LONG_BLANCHE + 0.0185); devant.receiveShadow = true; scene.add(devant);
  const filet = new THREE.Mesh(new THREE.BoxGeometry(3, 0.0016, 0.0016), new THREE.MeshStandardMaterial({ color: C.G.base, metalness: 1, roughness: 0.25, envMapIntensity: 2 })); filet.position.set(0, -0.0075, LONG_BLANCHE + 0.012); scene.add(filet);
  sol = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), piste(C)); sol.rotation.x = -Math.PI / 2; sol.position.set(0, -0.62, 2.10); scene.add(sol);

  for (const h of ['D', 'G']) {
    mains[h] = await new Main(h, P.peau || '#c08a68', C).charger(scene);
    mains[h].preparer(P.gestes[h], xDe, P.sections.filter(s => s.mains.includes(h)).map(s => [s.t0, s.t1]));
  }
  for (const n of P.notes) (parTouche[n.p] ||= []).push(n);
  if (C.boule) faireBoule(pm);
  taches = Array.from({ length: 230 }, (_, i) => ({ la: Math.asin(alea(i, 1) * 1.9 - 0.95), lo: alea(i, 2) * 6.283, k: 0.35 + 0.65 * alea(i, 3), c: alea(i, 4) < 0.45 ? C.D.base : alea(i, 4) < 0.75 ? '#ffffff' : C.G.base }));
  for (const h of ['D', 'G']) { // colonne de lumière aux bords doux
    const c = colonnes[h] = new OffscreenCanvas(128, 300), x = c.getContext('2d');
    for (let i = 0; i < 128; i++) { const u = (i - 63.5) / 64, a = Math.exp(-u * u * 5) - 0.0067, d = x.createLinearGradient(0, 300, 0, 0); d.addColorStop(0, rgba(C[h].base, a * 0.8)); d.addColorStop(0.5, rgba(C[h].base, a * 0.28)); d.addColorStop(1, rgba(C[h].base, 0)); x.fillStyle = d; x.fillRect(i, 0, 1, 300); }
  }
  fond = await faireFond(); grain = faireGrain();
  halo = new OffscreenCanvas(L / 4, H / 4); sHalo = halo.getContext('2d');
}

function faireBoule(pm) {
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50); cam.position.set(0, -0.35, 6.6); cam.lookAt(0, 0, 0);
  s.environment = pm.fromScene(ambiance(C, 1, 90), 0).texture;
  const G = new THREE.Group(); s.add(G); G.rotation.z = 0.05;
  G.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 32), new THREE.MeshStandardMaterial({ color: '#0b0710', roughness: 0.7, metalness: 0.4 })));
  const pos = [], etages = 30, cote = Math.PI / etages;
  for (let i = 0; i < etages; i++) { const la = -Math.PI / 2 + (i + 0.5) * cote, n = Math.max(3, Math.round(2 * Math.PI * Math.cos(la) / cote)); for (let k = 0; k < n; k++) pos.push([la, k / n * 2 * Math.PI]); }
  const M = new THREE.InstancedMesh(new THREE.BoxGeometry(cote * 0.92, cote * 0.92, 0.02), new THREE.MeshStandardMaterial({ color: '#f4eef6', metalness: 1, roughness: 0.06, envMapIntensity: 1.35 }), pos.length), o = new THREE.Object3D();
  boule = { normales: [] };
  pos.forEach(([la, lo], i) => {
    o.position.set(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)); o.up.set(0, 1, 0); o.lookAt(o.position.clone().multiplyScalar(2));
    o.rotateX((alea(i, 7) - 0.5) * 0.10); o.rotateY((alea(i, 8) - 0.5) * 0.10); o.updateMatrix(); M.setMatrixAt(i, o.matrix); boule.normales.push([o.position.clone(), new THREE.Vector3(0, 0, 1).applyQuaternion(o.quaternion)]);
  });
  G.add(M);
  for (const [c, k, x, y, z] of [['#fff2e0', 3, -2, 4, 4], [C.D.base, 6, 4, 0, 2], [C.ombre, 7, -4, -1, 1], [C.G.base, 3, 1, -4, 2]]) { const d = new THREE.DirectionalLight(c, k); d.position.set(x, y, z); s.add(d); }
  Object.assign(boule, { s, cam, G, toile: new OffscreenCanvas(BOULE.t, BOULE.t) }); boule.x = boule.toile.getContext('2d');
}

// Enfoncement d'une touche entre 0 et 1.
function enfoncement(p, t) {
  let e = 0;
  for (const n of parTouche[p] || []) if (t > n.t - 0.1 && t < n.t + n.d + 0.2) e = Math.max(e, lisse(n.t - 0.035, n.t + 0.01, t) * (1 - lisse(n.t + n.d - 0.01, n.t + n.d + 0.07, t)));
  return e;
}

async function faireFond() {
  const c = new OffscreenCanvas(L, H), x = c.getContext('2d');
  x.fillStyle = '#07030d'; x.fillRect(0, 0, L, H);
  if (P.fond) {
    const im = await createImageBitmap(await (await fetch(P.fond)).blob()), k = Math.max(L / im.width, 1200 / im.height);
    x.drawImage(im, (L - im.width * k) / 2, (1150 - im.height * k) / 2, im.width * k, im.height * k); x.fillStyle = rgba(C.nuit, 0.55); x.fillRect(0, 0, L, H);
  } else {
    const lueur = (cx, cy, r, c, a) => { const d = x.createRadialGradient(cx, cy, 0, cx, cy, r); d.addColorStop(0, rgba(c, a)); d.addColorStop(0.5, rgba(c, a * 0.32)); d.addColorStop(1, rgba(c, 0)); x.fillStyle = d; x.fillRect(0, 0, L, H); };
    lueur(540, 480, 980, C.ombre, 0.50); lueur(60, 980, 780, C.D.base, 0.40); lueur(1040, 900, 720, C.ombre, 0.55); lueur(940, 200, 560, C.D.base, 0.18); lueur(540, 1090, 520, C.G.base, 0.12);
  }
  return c;
}
function faireGrain() {
  const c = new OffscreenCanvas(512, 512), x = c.getContext('2d'), d = x.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) { const v = 128 + (alea(i, 9) - 0.5) * 120; d.data.set([v, v, v, 255], i * 4); } x.putImageData(d, 0, 0); return c;
}

const police = (t, w = 800) => `${w} ${t}px Outfit, "DejaVu Sans", sans-serif`;
const rond = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };
function etoile(x, y, r, a, c = '#fff', rot = 0) { // reflet en croix
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a; g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, k = i % 2 ? r * 0.09 : r; g.lineTo(Math.cos(q) * k, Math.sin(q) * k); } g.closePath(); g.fill();
  const d = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.5); d.addColorStop(0, 'rgba(255,255,255,.9)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
}

function decor(t) {
  const b = temps(t), p = pouls(t), tour = t * 0.42;
  g.drawImage(fond, 0, 0);
  g.save(); g.beginPath(); g.rect(0, 0, L, Y_CLAVIER); g.clip(); g.globalCompositeOperation = 'lighter';
  const cx = BOULE.x, cy = C.boule ? BOULE.y : -80;
  // Faisceaux
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.283 + tour * (i % 2 ? 0.35 : -0.25) + alea(i) * 0.5, l = 0.05 + 0.05 * alea(i, 2), c = [C.D.base, C.ombre, C.G.base][i % 3], R = 1300, k = (0.075 + 0.055 * p) * (i % 3 === 2 ? 0.7 : 1);
    const d = g.createRadialGradient(cx, cy, BOULE.r * 0.7, cx, cy, R); d.addColorStop(0, rgba(c, k * 1.5)); d.addColorStop(0.45, rgba(c, k * 0.6)); d.addColorStop(1, rgba(c, 0));
    for (const e of [1.15, 0.9, 0.65, 0.4]) { g.fillStyle = d; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - l * e) * R, cy + Math.sin(a - l * e) * R); g.lineTo(cx + Math.cos(a + l * e) * R, cy + Math.sin(a + l * e) * R); g.fill(); }
  }
  // Éclats de la boule sur le mur du fond
  if (C.boule) for (const o of taches) {
    const lo = o.lo + tour, z = Math.cos(o.la) * Math.cos(lo); if (z < 0.12) continue;
    const X = cx + Math.cos(o.la) * Math.sin(lo) / z * 330, Y = cy - Math.sin(o.la) / z * 420; if (X < -60 || X > L + 60 || Y < -60 || Y > Y_CLAVIER + 60) continue;
    const s = 9 + 7 / Math.max(0.25, z), a = o.k * (0.20 + 0.16 * p) * lisse(0.12, 0.35, z), d = Math.hypot(X - cx, Y - cy); if (d < BOULE.r) continue;
    g.save(); g.translate(X, Y); g.rotate(Math.atan2(Y - cy, X - cx)); g.scale(1 + 0.5 * (1 - z), 1); g.globalAlpha = a; g.fillStyle = o.c; rond(g, -s, -s * 0.8, 2 * s, 1.6 * s, s * 0.5); g.fill(); g.globalAlpha = a * 0.35; rond(g, -s * 1.6, -s * 1.4, 3.2 * s, 2.8 * s, s); g.fill(); g.restore();
  }
  g.restore();
  if (C.boule) {
    const { x: X, y: Y, r } = BOULE; let d = g.createRadialGradient(X, Y, r * 0.8, X, Y, r * 2.3); d.addColorStop(0, rgba(C.D.base, 0.42 + 0.18 * p)); d.addColorStop(0.4, rgba(C.ombre, 0.22)); d.addColorStop(1, rgba(C.ombre, 0)); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = d; g.fillRect(X - r * 2.4, Y - r * 2.4, r * 4.8, r * 4.8); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, Y - r); g.stroke();
    const q = 2 * r / 0.735; g.drawImage(boule.toile, X - q / 2, Y - q / 2, q, q);
    // Reflets francs : facettes alignées avec un projecteur
    g.save(); g.globalCompositeOperation = 'lighter'; const v = new THREE.Vector3(), w = new THREE.Vector3(), dirs = [[-0.42, 0.52, 0.74], [0.50, 0.24, 0.83], [0.08, -0.40, 0.91]].map(q => new THREE.Vector3(...q).normalize());
    boule.normales.forEach(([po, no], i) => { v.copy(no).applyEuler(boule.G.rotation); if (v.z < 0.2) return; let m = 0; for (const D of dirs) m = Math.max(m, v.dot(D)); const a = Math.pow(Math.max(0, m), 1400); if (a > 0.12) { w.copy(po).applyEuler(boule.G.rotation); etoile(X + w.x * r, Y - w.y * r, 38 + 62 * alea(i, 5) * a, Math.min(1, a * 1.2), '#fff', 0.2); } }); g.restore();
  }
  // Le bas du couloir s'assombrit pour que les notes ressortent
  const d = g.createLinearGradient(0, 620, 0, Y_CLAVIER); d.addColorStop(0, 'rgba(7,3,13,0)'); d.addColorStop(1, 'rgba(7,3,13,.62)'); g.fillStyle = d; g.fillRect(0, 620, L, Y_CLAVIER - 620);
}

function couloir(t) {
  g.save(); g.beginPath(); g.rect(0, HAUT_COULOIR, L, Y_CLAVIER - HAUT_COULOIR); g.clip();
  const v = (Y_CLAVIER - HAUT_COULOIR) / APPROCHE;
  for (const n of P.notes) {
    if (n.t - t > APPROCHE * 1.1 || n.t + n.d < t - 0.6) continue;
    const c = C[n.h], N = estNoire(n.p), w = largBlanche * (N ? 0.66 : 0.84), cx = xEcran(xDe.touche(n.p)), x = cx - w / 2, joue = t >= n.t && t < n.t + n.d;
    // Colonne de lumière au-dessus d'une touche jouée
    if (t >= n.t) { const f = Math.exp(-(t - n.t) * 3.6) * 0.34 + (joue ? 0.10 : 0); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, f * 2.2); g.drawImage(colonnes[n.h], cx - w * 0.95, Y_CLAVIER - 600, w * 1.9, 600); g.restore(); }
    if (n.t + n.d < t) continue;
    const y1 = Y_CLAVIER - (n.t - t) * v, y0 = Y_CLAVIER - (n.t + n.d - t) * v + 6, h = Math.max(20, y1 - y0), R = Math.min(20, w * 0.3);
    g.globalAlpha = lisse(HAUT_COULOIR + 10, HAUT_COULOIR + 170, y1);
    // Verre coloré : lueur, corps en dégradé, liseré clair, reflet
    g.shadowColor = c.base; g.shadowBlur = joue ? 60 : 30; const d = g.createLinearGradient(0, y0, 0, y0 + h); d.addColorStop(0, joue ? c.base : c.fonce); d.addColorStop(joue ? 0.6 : 0.85, joue ? c.clair : c.base); d.addColorStop(1, joue ? '#ffffff' : c.base); g.fillStyle = d; rond(g, x, y0, w, h, R); g.fill(); g.shadowBlur = 0;
    g.strokeStyle = c.clair; g.lineWidth = 3; rond(g, x + 1.5, y0 + 1.5, w - 3, h - 3, R - 1.5); g.stroke();
    g.save(); rond(g, x, y0, w, h, R); g.clip(); g.fillStyle = 'rgba(255,255,255,.20)'; rond(g, x + w * 0.13, y0 + 9, w * 0.16, h - 18, 8); g.fill(); g.restore();
    const T = Math.min(38, w * (n.nom.length > 2 ? 0.50 : 0.56)), yy = Math.min(y1 - 15, Y_CLAVIER - 26); g.font = police(T); g.textAlign = 'center';
    if (yy - T > y0) { g.fillStyle = joue ? c.fonce : '#fff'; if (!joue) { g.shadowColor = c.fonce; g.shadowBlur = 8; } g.fillText(n.nom, cx, yy); g.shadowBlur = 0; }
  }
  g.restore();
}

function eclats(t) {
  g.save(); g.globalCompositeOperation = 'lighter';
  // Filet lumineux au ras des touches
  const p = pouls(t), d = g.createLinearGradient(0, 0, L, 0); d.addColorStop(0, C.G.base); d.addColorStop(0.5, '#ffffff'); d.addColorStop(1, C.D.base); g.fillStyle = d; g.globalAlpha = 0.75 + 0.25 * p; g.fillRect(0, Y_CLAVIER - 12, L, 3); g.globalAlpha = 0.20 + 0.12 * p; g.fillRect(0, Y_CLAVIER - 20, L, 19);
  for (const n of P.notes) {
    if (t < n.t || t > n.t + n.d + 1.1) continue;
    const c = C[n.h], x = xEcran(xDe.touche(n.p)), age = t - n.t, f = (0.5 + 0.7 * Math.exp(-age * 9)) * (1 - lisse(n.t + n.d - 0.05, n.t + n.d + 0.18, t));
    if (f > 0.01) {
      const R = 150, d = g.createRadialGradient(x, Y_CLAVIER - 10, 0, x, Y_CLAVIER - 10, R); d.addColorStop(0, rgba('#ffffff', 0.9)); d.addColorStop(0.16, rgba(c.clair, 0.55)); d.addColorStop(0.45, rgba(c.base, 0.28)); d.addColorStop(1, rgba(c.base, 0)); g.globalAlpha = f; g.fillStyle = d; g.fillRect(x - R, Y_CLAVIER - 10 - R, 2 * R, 2 * R);
      g.save(); g.translate(x, Y_CLAVIER - 10); g.scale(1, 0.05); const e = g.createRadialGradient(0, 0, 0, 0, 0, 230); e.addColorStop(0, rgba('#ffffff', 0.9)); e.addColorStop(1, rgba(c.base, 0)); g.fillStyle = e; g.fillRect(-230, -230, 460, 460); g.restore();
    }
    for (let i = 0; i < 16; i++) { // étincelles déterministes
      const a = alea(n.t * 3.7 + n.p, i), b = alea(n.t * 1.9 + n.p, i + 40), vie = 0.45 + 0.6 * b, q = age / vie; if (q > 1) continue;
      const X = x + (a - 0.5) * 210 * q ** 0.6 + Math.sin(age * 6 + i) * 6, Y = Y_CLAVIER - 12 - (90 + 250 * b) * q ** 0.55 + 70 * q * q, r = (1 - q) * (i % 4 === 0 ? 17 : 4.2);
      if (i % 4 === 0) etoile(X, Y, r + 3, (1 - q) * 0.95, c.clair, 0.3 * a); else { g.globalAlpha = (1 - q) * 0.95; g.fillStyle = i % 3 ? c.clair : c.base; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); }
    }
  }
  g.restore();
}

function textes(t) {
  const d = g.createLinearGradient(0, 0, 0, 360); d.addColorStop(0, 'rgba(7,3,13,.80)'); d.addColorStop(0.75, 'rgba(7,3,13,.45)'); d.addColorStop(1, 'rgba(7,3,13,0)'); g.fillStyle = d; g.fillRect(0, 0, L, 360);
  g.textAlign = 'center'; let T = 104; do g.font = `${C.boule ? 400 : 800} ${T}px ${C.titre}`; while (g.measureText(P.titre).width > 900 && (T -= 2)); 
  g.save(); g.shadowColor = C.D.base; g.shadowBlur = 38 + 22 * pouls(t); g.fillStyle = C.D.base; g.fillText(P.titre, L / 2, 218); g.shadowBlur = 0; const m = g.createLinearGradient(0, 218 - T * 0.8, 0, 226); m.addColorStop(0, '#ffffff'); m.addColorStop(0.55, C.D.clair); m.addColorStop(1, C.G.clair); g.fillStyle = m; g.fillText(P.titre, L / 2, 218); g.restore();
  const s = P.sections.findLast(s => t >= s.t0 - s.avance) || P.sections[0], a = P.sections.indexOf(s) ? lisse(0, 0.3, t - s.t0 + s.avance) : 1;
  const acc = s.mains === 'G' ? s.accords.findLast(c => t >= c.t - 0.1) : null, txt = acc ? 'Main gauche : ' + acc.nom : s.texte;
  const pastille = (txt, y, T, fd, enc, a) => { g.globalAlpha = a; g.font = police(T, 600); const w = g.measureText(txt).width + T * 1.5, h = T * 1.75; g.fillStyle = fd; rond(g, L / 2 - w / 2, y, w, h, h / 2); g.fill(); g.fillStyle = enc; g.fillText(txt, L / 2, y + h / 2 + T * 0.35); g.globalAlpha = 1; };
  pastille(txt, 252, 36, s.mains === 'D' ? C.D.base : s.mains === 'G' ? C.G.base : 'rgba(255,255,255,.94)', s.mains === 'D' ? '#fff' : C.nuit, a);
  if (P.appel && t > P.appel.t) { const a = lisse(P.appel.t, P.appel.t + 0.35, t); pastille(P.appel.texte, 830 + (1 - a) * 40, 52, '#fff', C.nuit, a); }
}

function projections(t) { // éclats de la boule projetés sur le clavier et les mains
  const { c, x, tx } = gobo; x.fillStyle = '#120d18'; x.fillRect(0, 0, 1024, 1024);
  for (const o of taches) { const lo = o.lo - t * 0.42, z = Math.cos(o.la) * Math.cos(lo); if (z < 0.2) continue; const X = 512 + Math.cos(o.la) * Math.sin(lo) / z * 420, Y = 512 + Math.sin(o.la) / z * 420, s = 7 + 4 / z, d = x.createRadialGradient(X, Y, 0, X, Y, s); d.addColorStop(0, o.c); d.addColorStop(0.55, o.c); d.addColorStop(1, rgba(o.c, 0)); x.globalAlpha = o.k; x.fillStyle = d; x.fillRect(X - s, Y - s, 2 * s, 2 * s); }
  x.globalAlpha = 1; tx.needsUpdate = true;
}

export function dessiner(t) {
  const p = pouls(t);
  if (C.boule) { projections(t); boule.G.rotation.y = t * 0.42; rendu.setSize(BOULE.t, BOULE.t, false); rendu.render(boule.s, boule.cam); boule.x.clearRect(0, 0, BOULE.t, BOULE.t); boule.x.drawImage(rendu.domElement, 0, 0); rendu.setSize(L, H3D, false); }
  let i = 0; for (const l of lampes) l.intensity = 0;
  for (const k in touches) {
    const q = touches[k], e = enfoncement(+k, t); q.pivot.rotation.x = e * (q.N ? 0.038 : 0.041);
    const n = (parTouche[k] || []).find(n => t >= n.t - 0.03 && t < n.t + n.d + 0.08), m = q.m.material;
    m.emissive.set(n ? C[n.h].base : '#000'); m.emissiveIntensity = e * (q.N ? 0.9 : 0.55); m.color.copy(q.base); if (n) m.color.lerp(new THREE.Color(C[n.h].base), e * 0.85);
    if (n && e > 0 && i < lampes.length) { const l = lampes[i++]; l.color.set(C[n.h].base); l.position.set(q.pivot.position.x, 0.035, 0.05); l.intensity = e * (0.05 + 0.05 * Math.exp(-6 * Math.max(0, t - n.t))); }
  }
  sol.material.uniforms.uTemps.value = temps(t) + 100; sol.material.uniforms.uPouls.value = p;
  for (const h of ['D', 'G']) mains[h].poser(t, enfoncement);
  rendu.render(scene, camera);
  decor(t); couloir(t); g.drawImage(rendu.domElement, 0, Y3D); eclats(t);
  // Halo : les zones très claires débordent, comme avec un vrai objectif
  sHalo.globalCompositeOperation = 'copy'; sHalo.filter = 'brightness(.55) contrast(2.8) blur(8px)'; sHalo.drawImage(toile, 0, 0, L / 4, H / 4); sHalo.filter = 'none';
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.28; g.imageSmoothingQuality = 'high'; g.drawImage(halo, 0, 0, L, H); g.restore();
  const v = g.createRadialGradient(L / 2, 1000, 620, L / 2, 1000, 1250); v.addColorStop(0, 'rgba(4,1,9,0)'); v.addColorStop(1, 'rgba(4,1,9,.72)'); g.fillStyle = v; g.fillRect(0, 0, L, H);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.07; const f = Math.round(t * 30), gx = -Math.floor(alea(f, 1) * 512), gy = -Math.floor(alea(f, 2) * 512); for (let x = gx; x < L; x += 512) for (let y = gy; y < H; y += 512) g.drawImage(grain, x, y); g.restore();
  textes(t);
}
window.piano = { init, dessiner, image: (t, q = 0.93) => { dessiner(t); return toile.toDataURL('image/jpeg', q); } };
