// node rendu.mjs projet.json sortie.mp4 [--image t]  — transforme un projet en vidéo muette (ou en image).
import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { spawn } from 'child_process'; import { createRequire } from 'module';
const racine = path.resolve(import.meta.dirname, '..'), [projet, sortie, ...opt] = process.argv.slice(2);
const P = JSON.parse(fs.readFileSync(projet)), req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { console.error("Playwright manque : npm install playwright && npx playwright install chromium"); process.exit(1); }
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary' };
if (P.fond) P.fond = '/__fond?' + encodeURIComponent(path.resolve(P.fond));
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), f = u.pathname === '/__fond' ? decodeURIComponent(P.fond.split('?')[1]) : path.join(racine, path.normalize(u.pathname));
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const url = `http://127.0.0.1:${srv.address().port}/rendu/index.html`;
async function ouvrir() {
  const nav = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await nav.newPage();
  page.on('pageerror', e => console.error('Erreur de scène :', e.message)); page.on('console', m => m.type() === 'error' && console.error(m.text()));
  await page.goto(url); await page.waitForFunction(() => window.piano); await page.evaluate(p => window.piano.init(p), P); return [nav, page];
}
const image = async (page, t) => Buffer.from((await page.evaluate(t => window.piano.image(t), t)).split(',')[1], 'base64');
if (opt[0] === '--image') {
  const [nav, page] = await ouvrir();
  for (const t of opt[1].split(',')) { const d = Date.now(); fs.writeFileSync(sortie.replace('%', t), await image(page, +t)); console.log(t, Date.now() - d, 'ms'); }
  await nav.close();
} else {
  const N = Math.round(P.duree * P.ips), k = Math.max(1, +(process.env.PROCESSUS || Math.min(4, os.cpus().length))), dos = fs.mkdtempSync(path.join(os.tmpdir(), 'piano-')); let fait = 0; const t0 = Date.now();
  const aff = setInterval(() => { const s = (Date.now() - t0) / 1000; console.log(`  image ${fait}/${N} — encore ${fait ? Math.round(s / fait * (N - fait)) : '?'} s`); }, 20000);
  const segs = await Promise.all([...Array(k).keys()].map(async i => {
    const a = Math.floor(N * i / k), b = Math.floor(N * (i + 1) / k), f = path.join(dos, `s${i}.mp4`), [nav, page] = await ouvrir();
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', P.ips, '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-maxrate', '6M', '-bufsize', '12M', '-pix_fmt', 'yuv420p', f], { stdio: ['pipe', 'inherit', 'inherit'] }), fini = new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
    for (let n = a; n < b; n++) { if (!ff.stdin.write(await image(page, n / P.ips))) await new Promise(r => ff.stdin.once('drain', r)); fait++; }
    ff.stdin.end(); await fini; await nav.close(); return f;
  }));
  clearInterval(aff); fs.writeFileSync(path.join(dos, 'l.txt'), segs.map(s => `file '${s}'`).join('\n'));
  await new Promise((r, j) => spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dos, 'l.txt'), '-c', 'copy', sortie], { stdio: 'inherit' }).on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
  fs.rmSync(dos, { recursive: true }); console.log(`  ${N} images en ${Math.round((Date.now() - t0) / 1000)} s`);
}
srv.close();
