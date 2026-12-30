// Dessine l'image de la vidéo à l'instant t. Tout dépend uniquement de t : le rendu peut se faire en parallèle.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LARG, LONG_BLANCHE, LONG_NOIRE, HAUT_NOIRE, estNoire, rang } from './clavier.js';
import { Main } from './mains.js';

const L = 1080, H = 1920, Y_CLAVIER = 1090, H3D = H - Y_CLAVIER + 40, Y3D = H - H3D;
const COUL = { D: { base: '#ff7a59', clair: '#ffc2ad', nuit: '#3a1712' }, G: { base: '#38c6b4', clair: '#aef0e6', nuit: '#0b302c' } };
const APPROCHE = 2.3; // secondes de notes visibles au-dessus du clavier
const toile = document.getElementById('sortie'), g = toile.getContext('2d');
let P, rendu, scene, camera, touches = {}, mains = {}, xDe, xEcran, largBlanche, lumieres = {}, fond, parTouche = {};
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function init(projet) {
  P = projet;
  const r0 = Math.floor(rang(P.etendue[0])), r1 = Math.ceil(rang(P.etendue[1])), milieu = (r0 + r1 + 1) / 2, nb = r1 - r0 + 1;
  xDe = r => (r + 0.5 - milieu) * LARG; xDe.touche = p => xDe(rang(p));
  rendu = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  rendu.setSize(L, H3D, false); rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.02;
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(rendu); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38;

  // Caméra au-dessus du pianiste ; cadrée pour que l'arrière des touches remplisse exactement la largeur.
  const incl = 0.90, dist = 0.95, W = nb * LARG;
  camera = new THREE.PerspectiveCamera(10, L / H3D, 0.05, 5);
  camera.position.set(0, Math.sin(incl) * dist, Math.cos(incl) * dist); camera.lookAt(0, 0, 0);
  camera.fov = 2 * Math.atan(W / (L / H3D) / 2 / dist) * 180 / Math.PI;
  camera.setViewOffset(L, H3D, 0, H3D / 2 - 40, L, H3D); // z = 0 tombe à Y_CLAVIER
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  xEcran = x => L / 2 + x / W * L; largBlanche = L / nb;

  const cle = new THREE.DirectionalLight('#fff1e2', 2.5); cle.position.set(-0.35, 0.9, 0.05); cle.castShadow = true;
  Object.assign(cle.shadow.camera, { left: -W * 0.75, right: W * 0.75, top: 0.5, bottom: -0.5, near: 0.1, far: 2 }); cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.002; cle.shadow.radius = 5;
  scene.add(cle);
  const contre = new THREE.DirectionalLight('#8fb7ff', 0.7); contre.position.set(0.6, 0.35, -0.5); scene.add(contre);

  const mb = new THREE.MeshPhysicalMaterial({ color: '#efece6', roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const mn = new THREE.MeshPhysicalMaterial({ color: '#0d0e11', roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const gb = new RoundedBoxGeometry(LARG - 0.0009, 0.020, LONG_BLANCHE, 3, 0.0013), gn = new RoundedBoxGeometry(0.0125, 0.020, LONG_NOIRE, 3, 0.0022);
  for (let p = 21; p <= 108; p++) {
    const r = rang(p); if (r < r0 - 4 || r > r1 + 4) continue;
    const N = estNoire(p), pivot = new THREE.Group(); pivot.position.set(xDe(r), 0, -0.09);
    const m = new THREE.Mesh(N ? gn : gb, (N ? mn : mb).clone()); m.position.set(0, N ? HAUT_NOIRE - 0.010 : -0.010, 0.09 + (N ? LONG_NOIRE : LONG_BLANCHE) / 2);
    m.castShadow = N; m.receiveShadow = true; pivot.add(m); scene.add(pivot); touches[p] = { pivot, m, N };
  }
  const bois = new THREE.MeshPhysicalMaterial({ color: '#15161c', roughness: 0.42, clearcoat: 0.4 });
  const devant = new THREE.Mesh(new RoundedBoxGeometry(3, 0.03, 0.03, 3, 0.004), bois); devant.position.set(0, -0.024, LONG_BLANCHE + 0.0165); devant.receiveShadow = true; scene.add(devant);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshStandardMaterial({ color: '#0e1017', roughness: 1 })); sol.rotation.x = -Math.PI / 2; sol.position.set(0, -0.16, 0.9); scene.add(sol);
  const feutre = new THREE.Mesh(new THREE.BoxGeometry(3, 0.004, 0.006), new THREE.MeshStandardMaterial({ color: '#6d1f2b', roughness: 1 })); feutre.position.set(0, 0.0135, -0.004); scene.add(feutre);

  for (const h of ['D', 'G']) {
    mains[h] = await new Main(h, P.peau || '#c98d6b').charger(scene);
    mains[h].preparer(P.gestes[h], xDe, P.sections.filter(s => s.mains.includes(h)).map(s => [s.t0, s.t1]));
  }
  for (const n of P.notes) (parTouche[n.p] ||= []).push(n);
  fond = await faireFond();
  await document.fonts.ready;
}

// Enfoncement d'une touche entre 0 et 1.
function enfoncement(p, t) {
  let e = 0;
  for (const n of parTouche[p] || []) if (t > n.t - 0.1 && t < n.t + n.d + 0.2) e = Math.max(e, lisse(n.t - 0.035, n.t + 0.01, t) * (1 - lisse(n.t + n.d - 0.01, n.t + n.d + 0.07, t)));
  return e;
}

async function faireFond() {
  const c = new OffscreenCanvas(L, H), x = c.getContext('2d');
  if (P.fond) {
    const im = await createImageBitmap(await (await fetch(P.fond)).blob()), k = Math.max(L / im.width, 1200 / im.height);
    x.filter = 'saturate(.9)'; x.drawImage(im, (L - im.width * k) / 2, (1150 - im.height * k) / 2, im.width * k, im.height * k); x.filter = 'none';
    x.fillStyle = 'rgba(12,14,22,.62)'; x.fillRect(0, 0, L, H);
  } else {
    const d = x.createLinearGradient(0, 0, 0, Y_CLAVIER); d.addColorStop(0, '#191c2b'); d.addColorStop(1, '#0d0f18'); x.fillStyle = d; x.fillRect(0, 0, L, H);
  }
  const bas = x.createLinearGradient(0, Y_CLAVIER - 420, 0, Y_CLAVIER); bas.addColorStop(0, 'rgba(8,9,15,0)'); bas.addColorStop(1, 'rgba(8,9,15,.75)'); x.fillStyle = bas; x.fillRect(0, 0, L, Y_CLAVIER);
  x.fillStyle = '#08090f'; x.fillRect(0, Y_CLAVIER, L, H);
  return c;
}

const police = (t, w = 700) => `${w} ${t}px "Nunito Sans", "Avenir Next", "Segoe UI", "DejaVu Sans", sans-serif`;
function rond(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }

function couloir(t) {
  g.save(); g.beginPath(); g.rect(0, 322, L, Y_CLAVIER - 322); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.055)'; g.lineWidth = 2;
  for (const q in touches) if (q % 12 === 0 || q % 12 === 5) { const x = xEcran(xDe.touche(+q)) - largBlanche / 2; g.beginPath(); g.moveTo(x, 330); g.lineTo(x, Y_CLAVIER); g.stroke(); }
  const v = (Y_CLAVIER - 330) / APPROCHE;
  for (const n of P.notes) {
    if (n.t - t > APPROCHE * 1.25 || n.t + n.d < t - 0.05) continue;
    const c = COUL[n.h], N = estNoire(n.p), w = largBlanche * (N ? 0.62 : 0.86), x = xEcran(xDe.touche(n.p)) - w / 2;
    const y1 = Y_CLAVIER - (n.t - t) * v, y0 = Y_CLAVIER - (n.t + n.d - t) * v + 5, joue = t >= n.t && t < n.t + n.d;
    g.globalAlpha = (n.muet ? 0.22 : 1) * lisse(290, 430, y1);
    g.fillStyle = joue ? c.clair : c.base; rond(x, y0, w, Math.max(16, y1 - y0), 13); g.fill();
    if (N && !joue) { g.fillStyle = 'rgba(0,0,0,.24)'; g.fill(); }
    if (!n.muet) {
      const T = Math.min(42, w * (n.nom.length > 2 && !N ? 0.52 : 0.6)), yy = Math.min(y1, Y_CLAVIER) - 13;
      g.font = police(T, 800); g.textAlign = 'center'; g.fillStyle = N ? '#fff' : c.nuit;
      if (yy - T > y0 - 6) g.fillText(n.nom, x + w / 2, yy);
      else { g.fillStyle = c.clair; g.fillText(n.nom, x + w / 2, y0 - 8); }
    }
  }
  g.globalAlpha = 1; g.restore();
}

function eclats(t) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const n of P.notes) {
    if (n.muet || t < n.t || t > n.t + n.d + 0.5) continue;
    const c = COUL[n.h].base, x = xEcran(xDe.touche(n.p)), f = (0.45 + 0.55 * Math.exp(-(t - n.t) * 7)) * (1 - lisse(n.t + n.d - 0.05, n.t + n.d + 0.15, t));
    if (f > 0) { const R = 95, d = g.createRadialGradient(x, Y_CLAVIER, 0, x, Y_CLAVIER, R); d.addColorStop(0, c); d.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = f * 0.8; g.fillStyle = d; g.fillRect(x - R, Y_CLAVIER - R, 2 * R, 2 * R); }
    for (let i = 0; i < 9; i++) { // étincelles déterministes
      const h = Math.sin((n.t * 91.7 + n.p * 13.1 + i * 47.3)) * 43758.5, a = h - Math.floor(h), h2 = Math.sin(h) * 1e4, b = h2 - Math.floor(h2), age = (t - n.t) / (0.35 + 0.35 * b); if (age > 1) continue;
      g.globalAlpha = (1 - age) * 0.9; g.fillStyle = COUL[n.h].clair; g.beginPath(); g.arc(x + (a - 0.5) * 120 * age ** 0.7, Y_CLAVIER - (60 + 120 * b) * age ** 0.6 + 40 * age * age, 3.4 * (1 - age) + 0.6, 0, 7); g.fill();
    }
  }
  g.restore();
}

function textes(t) {
  const d = g.createLinearGradient(0, 0, 0, 400); d.addColorStop(0, 'rgba(12,14,22,.92)'); d.addColorStop(0.72, 'rgba(12,14,22,.75)'); d.addColorStop(1, 'rgba(12,14,22,0)'); g.fillStyle = d; g.fillRect(0, 0, L, 400);
  g.textAlign = 'left'; g.fillStyle = '#fff'; let T = 64; do g.font = police(T--, 800); while (g.measureText(P.titre).width > 840); g.fillText(P.titre, 70, 196);
  const s = P.sections.findLast(s => t >= s.t0 - s.avance) || P.sections[0], i = P.sections.indexOf(s), a = lisse(0, 0.3, t - s.t0 + s.avance);
  g.globalAlpha = i ? a : 1; g.font = police(40, 700); g.fillStyle = s.mains === 'D' ? COUL.D.clair : s.mains === 'G' ? COUL.G.clair : '#d9dcea'; const acc = s.mains === 'G' && s.accords ? s.accords.findLast(c => t >= c.t - 0.1) : null; g.fillText(acc ? 'Main gauche : ' + acc.nom : s.texte, 70, 258); g.globalAlpha = 1;
  // Progression : une barre par étape
  const n = P.sections.length, W = 840, e = 10, tot = P.sections.reduce((q, s) => q + s.t1 - s.t0, 0); let x = 70;
  P.sections.forEach((q, k) => { const w = (W - e * (n - 1)) * (q.t1 - q.t0) / tot; g.fillStyle = 'rgba(255,255,255,.2)'; rond(x, 290, w, 8, 4); g.fill(); const f = Math.min(1, Math.max(0, (t - q.t0) / (q.t1 - q.t0))); if (f > 0.01) { g.fillStyle = '#fff'; rond(x, 290, w * f, 8, 4); g.fill(); } x += w + e; });
  if (P.appel && t > P.appel.t) {
    const a = lisse(P.appel.t, P.appel.t + 0.4, t); g.globalAlpha = a; g.font = police(52, 800); g.textAlign = 'center'; const w = g.measureText(P.appel.texte).width + 90;
    g.fillStyle = '#fff'; rond(L / 2 - w / 2, 560 + (1 - a) * 30, w, 108, 54); g.fill(); g.fillStyle = '#12141d'; g.fillText(P.appel.texte, L / 2, 632 + (1 - a) * 30); g.globalAlpha = 1;
  }
}

export function dessiner(t) {
  for (const p in touches) {
    const k = touches[p], e = enfoncement(+p, t); k.pivot.rotation.x = e * (k.N ? 0.038 : 0.041);
    const n = (parTouche[p] || []).find(n => t >= n.t - 0.03 && t < n.t + n.d + 0.08);
    k.m.material.emissive.set(n ? COUL[n.h].base : '#000'); k.m.material.emissiveIntensity = e * (k.N ? 0.55 : 0.42);
    k.m.material.color.set(k.N ? '#0d0e11' : '#efece6'); if (n) k.m.material.color.lerp(new THREE.Color(COUL[n.h].base), e * 0.75);
  }
  for (const h of ['D', 'G']) mains[h].poser(t, enfoncement);
  rendu.render(scene, camera);
  g.drawImage(fond, 0, 0); couloir(t); g.drawImage(rendu.domElement, 0, Y3D); eclats(t); textes(t);
}
window.piano = { init, dessiner, image: (t, q = 0.93) => { dessiner(t); return toile.toDataURL('image/jpeg', q); } };
