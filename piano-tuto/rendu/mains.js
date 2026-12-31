// Mains articulées : squelette WebXR (25 articulations) + cinématique inverse doigt par doigt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { peau, sequins } from './matieres.js';
import { LARG, LONG_BLANCHE, HAUT_NOIRE, estNoire } from './clavier.js';

const DOIGTS = [
  ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  ...['index', 'middle', 'ring', 'pinky'].map(n => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => `${n}-finger-${s}`)),
];
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1e-6))); return t * t * t * (t * (6 * t - 15) + 10); };
const mix = (a, b, t) => a + (b - a) * t;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export class Main {
  constructor(cote, couleurPeau, theme) { this.cote = cote; this.theme = theme; this.s = cote === 'D' ? 1 : -1; this.couleurPeau = couleurPeau; }

  async charger(scene) {
    const g = await new GLTFLoader().loadAsync(`/modeles/main-${this.cote === 'D' ? 'droite' : 'gauche'}.glb`);
    this.os = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (o.isSkinnedMesh) this.maille = o; if (/thumb|finger|wrist/.test(o.name)) this.os[o.name] = o; });
    // Pose de repos, exprimée dans le repère du poignet (-Z vers les doigts, +Y dos de la main).
    const inv = this.os.wrist.matrixWorld.clone().invert(), rel = {};
    for (const n in this.os) rel[n] = inv.clone().multiply(this.os[n].matrixWorld);
    this.chaines = DOIGTS.map(ch => ch.map((n, i) => {
      const m = (i ? rel[ch[i - 1]].clone().invert() : new THREE.Matrix4()).multiply(rel[n]);
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); m.decompose(p, q, e);
      return { nom: n, p, q };
    }));
    this.angles = [[0, 0, 0.1, 0.1], ...Array(4).fill(0).map(() => [0.3, 0, 0.5])];
    this.maille.frustumCulled = false; this.maille.castShadow = this.maille.receiveShadow = true;
    const bind = n => new THREE.Vector3().setFromMatrixPosition(this.os[n].matrixWorld);
    const plis = DOIGTS.flatMap((ch, d) => (d ? [2, 3] : [1, 2]).map(i => ({ p: bind(ch[i]), a: bind(ch[i + 1]).sub(bind(ch[i])).normalize() })));
    this.maille.material = peau(this.couleurPeau, plis, DOIGTS.map(ch => bind(ch.at(-1))), DOIGTS.slice(1).map(ch => bind(ch[1])), bind('wrist'));
    scene.add(g.scene); this.racine = g.scene;
    // Ongles
    const matO = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(this.couleurPeau).lerp(new THREE.Color('#ffc9bd'), 0.42), roughness: 0.3, clearcoat: 0.45, clearcoatRoughness: 0.2 });
    // Chaque ongle est posé sur la surface réelle de la dernière phalange.
    const pos = this.maille.geometry.attributes.position, v = new THREE.Vector3();
    this.ongles = DOIGTS.map((ch, d) => {
      const M = this.os[ch.at(-2)].matrixWorld.clone().invert(), zc = -0.0125; let y = 0, n = 0, xs = 0;
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(M); if (Math.abs(v.x) < 0.0045 && Math.abs(v.z - zc) < 0.005 && Math.abs(v.y) < 0.011 && v.y > 0.002) { y += v.y; n++; xs += v.x; } }
      const [lx, lz] = d === 0 ? [0.0062, 0.0074] : d === 4 ? [0.0043, 0.0054] : [0.0052, 0.0064];
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), matO); m.scale.set(lx, 0.0021, lz); m.receiveShadow = true; scene.add(m);
      m.userData.p = new THREE.Vector3(n ? xs / n : 0, (n ? y / n : 0.005) - 0.0011, zc); return m;
    });
    // Manche
    const pts = [[0.0290, 0.004], [0.0325, 0.0], [0.0345, 0.004], [0.0345, 0.024], [0.0330, 0.027], [0.0360, 0.031], [0.0400, 0.10], [0.0460, 0.30]].map(a => new THREE.Vector2(...a));
    this.manche = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), sequins(...this.theme.manche));
    this.manche.castShadow = this.manche.receiveShadow = true; scene.add(this.manche);
    return this;
  }

  // Cinématique directe d'un doigt ; renvoie la matrice de chaque articulation (repère poignet).
  direct(d, a) {
    const ch = this.chaines[d], out = []; let m = new THREE.Matrix4();
    ch.forEach((j, i) => {
      const q = j.q.clone();
      const tourne = (axe, v) => q.multiply(new THREE.Quaternion().setFromAxisAngle(axe, v));
      if (d === 0) {
        if (i === 0) { tourne(Y, a[1]); tourne(X, -a[0]); } else if (i === 1) tourne(X, -a[2]); else if (i === 2) tourne(X, -a[3]);
      } else {
        if (i === 1) { tourne(Y, a[1]); tourne(X, -a[0]); } else if (i === 2) tourne(X, -a[2]); else if (i === 3) tourne(X, -a[2] * 0.55);
      }
      m = m.clone().multiply(new THREE.Matrix4().compose(j.p, q, new THREE.Vector3(1, 1, 1))); out.push(m);
    });
    return out;
  }

  // Moindres carrés amortis vers la cible, avec rappel vers une posture naturelle.
  // Le départ est toujours le même : chaque image ne dépend que de l'instant t, donc le rendu peut être découpé.
  resoudre(d, cible) {
    const repos = d === 0 ? [0.05, 0, 0.15, 0.25] : [0.45, 0, 0.75], a = [...repos], n = a.length;
    const bornes = d === 0 ? [[-0.7, 0.8], [-0.8, 0.8], [-0.3, 0.9], [-0.2, 1.0]] : [[-0.5, 1.4], [-0.45, 0.45], [0.08, 1.6]];
    const bout = v => new THREE.Vector3().setFromMatrixPosition(this.direct(d, v).at(-1)), rappel = 0.0025;
    // Cible ramenée dans la portée du doigt, sinon il se tord.
    if (d) { const ms = this.direct(d, [0, 0, 0]), o = new THREE.Vector3().setFromMatrixPosition(ms[1]), l = this.chaines[d].slice(2).reduce((q, j) => q + j.p.length(), 0) * 0.985, v = cible.clone().sub(o); if (v.length() > l) cible = o.add(v.setLength(l)); }
    for (let k = 0; k < 14; k++) {
      const p = bout(a), e = cible.clone().sub(p), J = [];
      for (let i = 0; i < n; i++) { const b = [...a]; b[i] += 1e-3; J.push(bout(b).sub(p).multiplyScalar(1e3)); }
      const A = [], B = [];
      for (let i = 0; i < n; i++) { A.push(J.map((c, j) => J[i].dot(c) + (i === j ? 2e-6 + rappel * rappel : 0))); B.push(J[i].dot(e) + rappel * rappel * (repos[i] - a[i])); }
      for (let i = 0; i < n; i++) for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; B[r] -= f * B[i]; }
      const dx = Array(n).fill(0);
      for (let i = n - 1; i >= 0; i--) { let s = B[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * dx[c]; dx[i] = s / A[i][i]; }
      for (let i = 0; i < n; i++) a[i] = Math.min(bornes[i][1], Math.max(bornes[i][0], a[i] + Math.max(-0.35, Math.min(0.35, dx[i]))));
    }
    return a;
  }

  preparer(evts, xDe, actifs) {
    // evts : [{t, fin, c, notes:[{p, f, t, fin}]}] ; actifs : plages où la main joue.
    this.evts = evts; this.xDe = xDe; this.actifs = actifs;
    this.parDoigt = [1, 2, 3, 4, 5].map(f => evts.flatMap(e => e.notes.filter(n => n.f === f)));
  }

  poser(t, enfoncement) {
    const E = this.evts; if (!E.length) { this.visible(false); return; }
    let i = -1; while (i + 1 < E.length && E[i + 1].t <= t) i++;
    const a = E[Math.max(0, i)], b = E[Math.min(E.length - 1, i + 1)];
    const debut = Math.max(Math.min(a.fin - 0.05, b.t - 0.16), b.t - 0.42), k = i < 0 ? 1 : lisse(debut, b.t - 0.05, t);
    const c = mix(a.c, b.c, k), noir = mix(+a.notes.some(n => estNoire(n.p)), +b.notes.some(n => estNoire(n.p)), k);
    // Présence : la main se retire quand elle n'a rien à jouer.
    let pres = 0; for (const [t0, t1] of this.actifs) pres = Math.max(pres, lisse(t0 - 0.9, t0 - 0.2, t) * (1 - lisse(t1 + 0.1, t1 + 0.8, t)));
    this.visible(pres > 0.002);
    // Poids de la frappe : le poignet descend légèrement à chaque attaque.
    let poids = 0; for (const e of E) if (Math.abs(t - e.t) < 0.6) poids += Math.exp(-(((t - e.t - 0.03) / 0.07) ** 2));
    const saut = Math.sin(Math.PI * k) * Math.min(1, Math.abs(a.c - b.c) / 4) * 0.012, s = this.s;
    const souffle = Math.sin(t * 1.3 + s) * 0.0012;
    const xc = this.xDe(c);
    const lacet = -s * 0.10 + Math.max(-0.22, Math.min(0.22, -xc * 0.55));
    const pw = new THREE.Vector3(xc + s * 0.004, 0.044 + saut + souffle - Math.min(1, poids) * 0.0035, 0.257 - noir * 0.021);
    pw.x += Math.sin(lacet) * 0.140; // le poignet recule du côté opposé à la rotation
    pw.z += (1 - pres) * 0.24; pw.y += Math.sin(Math.PI * pres) * 0.02 - (1 - pres) * 0.02;
    const qw = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06 - Math.min(1, poids) * 0.02, lacet, s * -0.05, 'YXZ'));
    const W = new THREE.Matrix4().compose(pw, qw, new THREE.Vector3(1, 1, 1)), Winv = W.clone().invert();
    this.poserOs('wrist', W);
    const zNat = [0.137, 0.106, 0.099, 0.105, 0.124];
    for (let d = 0; d < 5; d++) {
      const nat = new THREE.Vector3(xc + s * (d - 2) * LARG * 0.97, 0.014, zNat[d] - noir * 0.018);
      let cible = nat.clone();
      for (const n of this.parDoigt[d]) {
        if (t < n.t - 0.4 || t > n.fin + 0.4) continue;
        const w = lisse(n.t - 0.30, n.t - 0.07, t) * (1 - lisse(n.fin - 0.01, n.fin + 0.16, t));
        const N = estNoire(n.p), z = N ? 0.078 : Math.min(LONG_BLANCHE - 0.012, zNat[d] - noir * 0.006);
        const enf = enfoncement(n.p, t), elan = Math.exp(-(((t - n.t + 0.10) / 0.05) ** 2)) * 0.007;
        const contact = lisse(n.t - 0.06, n.t, t) * (1 - lisse(n.fin - 0.02, n.fin + 0.08, t));
        const y = (N ? HAUT_NOIRE : 0) + 0.0065 - enf * 0.0088 * (N ? 0.75 : 1) + (1 - contact) * 0.008 + elan;
        cible.lerp(new THREE.Vector3(this.xDe.touche(n.p), y, z), w);
      }
      cible.z += (1 - pres) * 0.24; cible.y += Math.sin(Math.PI * pres) * 0.02;
      const ang = this.resoudre(d, cible.applyMatrix4(Winv)), ms = this.direct(d, ang);
      this.chaines[d].forEach((j, i) => this.poserOs(j.nom, W.clone().multiply(ms[i])));
      const mo = W.clone().multiply(ms.at(-2)), o = this.ongles[d], p = o.userData.p;
      o.position.copy(p).applyMatrix4(mo); o.quaternion.setFromRotationMatrix(mo).multiply(this.ongleQ);
    }
    this.manche.position.copy(new THREE.Vector3(0, 0.000, 0.006).applyMatrix4(W)); this.manche.scale.set(1, 1, 0.74);
    this.manche.quaternion.copy(qw).multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2));
  }
  ongleQ = new THREE.Quaternion().setFromAxisAngle(X, -0.16);

  poserOs(nom, M) { const o = this.os[nom], e = new THREE.Vector3(); M.decompose(o.position, o.quaternion, e); }
  visible(v) { this.racine.visible = this.manche.visible = v; this.ongles.forEach(o => o.visible = v); }
}
