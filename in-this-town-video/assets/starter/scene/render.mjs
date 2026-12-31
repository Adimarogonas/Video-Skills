// node render.mjs out.mp4 [from to]   render all, or frames from..to
// node render.mjs --snap 0.2,1,2   still frames into snaps/
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import puppeteer from 'puppeteer-core';
const root = import.meta.dirname, FPS = 30;
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => f && fs.existsSync(f));
if (!chrome) { console.error('Chrome not found: set CHROME=/path/to/chrome'); process.exit(1); }
const b = await puppeteer.launch({ executablePath: chrome, headless: true, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist'] });
let code = 0;
try {
  const p = await b.newPage(); const broken = new Promise((_, no) => p.on('pageerror', e => no(new Error('scene error: ' + e.message)))); broken.catch(() => {}); p.on('console', m => ['error', 'warn'].includes(m.type()) && console.error(m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await Promise.race([p.waitForFunction('window.ready', { timeout: 60000 }), broken]);
  const grab = async t => Buffer.from((await p.evaluate(t => window.grab(t), t)).split(',')[1], 'base64');
  if (process.argv[2] === '--snap') { fs.mkdirSync(path.join(root, 'snaps'), { recursive: true }); for (const t of process.argv[3].split(',')) fs.writeFileSync(path.join(root, 'snaps', `t${t}.jpg`), await grab(+t)); }
  else {
    const { duration } = JSON.parse(fs.readFileSync(path.join(root, 'timeline.json'))), from = +(process.argv[3] ?? 0), n = +(process.argv[4] ?? Math.round(duration * FPS));
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', process.argv[2]], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = from; i < n; i++) if (!ff.stdin.write(await grab(i / FPS))) await new Promise(r => ff.stdin.once('drain', r));
    ff.stdin.end(); code = await new Promise(r => ff.on('close', r)); console.log(`${n - from} frames, ffmpeg exit ${code}`);
  }
} catch (e) { console.error(e.message); code = 1; } finally { await b.close(); srv.close(); }
process.exit(code);
