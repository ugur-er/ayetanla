// Play Store telefon ekran görüntülerini üretir (Türkçe, 1080×2160 PNG).
//
// Uygulamanın web sürümünü görünmez bir Chrome'da temiz verilerle açar, birkaç
// kart çalışıp gerçek ekranları çeker. Ek paket gerekmez (Node 22 + Chrome).
//
//   npx expo start --web --port 8081        (ayrı bir terminalde)
//   node scripts/store-shots.mjs store/screenshots
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = process.argv[2] ?? 'store/screenshots';
const BASE = process.env.SHOT_URL ?? 'http://localhost:8081';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
const VIEW = { width: 360, height: 720, deviceScaleFactor: 3, mobile: true };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = mkdtempSync(join(tmpdir(), 'ayetanla-shots-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--lang=tr',
    '--no-first-run',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore', env: { ...process.env, LANGUAGE: 'tr' } },
);

let socket;
let nextId = 0;
const waiting = new Map();

async function connect() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = pages.find((p) => p.type === 'page');
      if (page) {
        socket = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          socket.onopen = resolve;
          socket.onerror = reject;
        });
        socket.onmessage = (event) => {
          const message = JSON.parse(event.data);
          waiting.get(message.id)?.(message);
          waiting.delete(message.id);
        };
        return;
      }
    } catch {
      // Chrome henüz açılmadı
    }
    await sleep(250);
  }
  throw new Error('Chrome açılmadı');
}

function send(method, params = {}) {
  nextId += 1;
  const id = nextId;
  return new Promise((resolve, reject) => {
    waiting.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

/** Yazısı verilen öğenin ekrandaki yeri; görünmüyorsa null. */
const locate = (text, starts = false) =>
  evaluate(`(() => {
    const want = ${JSON.stringify(text)};
    const clean = (s) => s.replace(/[\\uE000-\\uF8FF]/g, '').trim();
    const hit = [...document.querySelectorAll('div,span')].filter((e) => {
      if (e.childElementCount) return false;
      const t = clean(e.textContent);
      return ${starts} ? t.startsWith(want) : t === want;
    });
    for (const e of hit.reverse()) {
      e.scrollIntoView({ block: 'nearest' });
      const r = e.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const top = document.elementFromPoint(x, y);
      if (r.width && top && (top === e || top.contains(e) || e.contains(top))) return { x, y };
    }
    return null;
  })()`);

async function waitFor(text, starts = false, timeout = 60000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const at = await locate(text, starts);
    if (at) return at;
    await sleep(300);
  }
  throw new Error(`görünmedi: ${text} — ${await evaluate('document.body.innerText.slice(0, 300)')}`);
}

async function click({ x, y }, pause = 700) {
  for (const type of ['mousePressed', 'mouseReleased'])
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  await sleep(pause);
}

const tap = async (text, starts = false, pause = 700) => click(await waitFor(text, starts), pause);
const scrollTop = () =>
  evaluate(`document.querySelectorAll('div').forEach((d) => { if (d.scrollTop) d.scrollTop = 0; })`);

async function shot(name) {
  await scrollTop();
  await sleep(600);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(OUT, name), Buffer.from(data, 'base64'));
  console.log('yazıldı:', join(OUT, name));
}

async function open(path) {
  await send('Page.navigate', { url: BASE + path });
  await sleep(4000);
}

async function study(count) {
  for (let i = 0; i < count; i += 1) {
    await tap('Anlamı göster', false, 350);
    await tap('Bildim', false, 450);
  }
}

try {
  mkdirSync(OUT, { recursive: true });
  await connect();
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', VIEW);
  await send('Emulation.setLocaleOverride', { locale: 'tr-TR' });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  await open('/');
  await tap('Geç', false, 2000);

  // Kart: ilk kelimelerden biri, anlamı açılmış hâlde
  await tap('Başla', false, 2500);
  await study(3);
  await tap('Anlamı göster', false, 1200);
  await shot('02-kart.png');
  await tap('Bildim', false, 500);
  await study(6);

  // Yeni kelimeler bitti, âyet turu kaldı: Bugün ekranı yarı dolu halkayla
  await open('/');
  await waitFor('Devam et');
  await shot('01-bugun.png');

  // Âyette bul: doğru cevap işaretli
  await open('/context');
  await tap('Arapça boşluğu doldur', false, 2500);
  for (let tries = 0; tries < 90; tries += 1) {
    const fits = await evaluate(`(() => {
      const options = [...document.querySelectorAll('[tabindex="0"]')].filter((b) => /^[\\u0600-\\u06FF\\s]+$/.test(b.innerText.replace(/[\\uE000-\\uF8FF]/g, '').trim()));
      const last = options.at(-1)?.getBoundingClientRect();
      // Mağaza görseli: kısa bir âyet; azap ve savaş konulu olmayan
      const heavy = /azap|azab|ateş|cehennem|kâfir|inkâr|zalim|zâlim|boşa|ziyan|lânet|öldür|düşman|helâk|sapık|yalan|münafık|müşrik|günah|suç|ölüm|savaş/i;
      return options.length >= 4 && last.bottom < innerHeight - 12 && !heavy.test(document.body.innerText);
    })()`);
    const options = await evaluate(`[...document.querySelectorAll('[tabindex="0"]')]
      .filter((b) => /^[\\u0600-\\u06FF\\s]+$/.test(b.innerText.replace(/[\\uE000-\\uF8FF]/g, '').trim()))
      .map((b) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })`);
    if (options.length === 0) break;
    await click(options[tries % options.length], 700);
    if (fits && (await evaluate(`/\\nDoğru\\n/.test('\\n' + document.body.innerText.replace(/[\\uE000-\\uF8FF]/g, '') + '\\n')`))) {
      await shot('03-ayette-bul.png');
      break;
    }
    const next = (await locate('Devam')) ?? (await locate('Sonucu gör'));
    if (!next) break;
    await click(next, 900);
    if (await locate('Yeni tur')) await tap('Yeni tur', false, 2500);
  }

  await open('/practice');
  await waitFor('Ne çalışmak istersin?');
  await shot('04-pratik.png');

  // Oku: Fâtiha
  await open('/read');
  await tap('Fâtiha', false, 2500);
  await shot('05-oku.png');

  await open('/cards');
  await waitFor('Tüm kelimeler');
  await shot('06-kartlarim.png');
} finally {
  socket?.close();
  chrome.kill();
  await sleep(1500);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
