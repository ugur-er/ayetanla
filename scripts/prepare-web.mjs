/**
 * Expo web çıktısını GitHub Pages için hazırlar.
 *
 * - SPA geri dönüşü için index.html'i 404.html olarak kopyalar.
 * - `_expo` klasörünün Jekyll tarafından yok sayılmaması için .nojekyll ekler.
 * - Yeni sürüm yayınlandığında tarayıcıda önbelleğe alınmış eski index.html
 *   silinmiş JS parçalarına işaret edebilir. Bu durumda sayfa bir kez
 *   önbelleği atlayarak yeniden yüklenir; kullanıcı boş ekranla kalmaz.
 *
 * Kullanım: node scripts/prepare-web.mjs [dist]
 */
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist');
const indexPath = path.join(dist, 'index.html');

const guard = `
    <script>
      // Sürüm değişiminde eski index.html'in işaret ettiği JS parçaları
      // silinmiş olabilir. Bir kez önbelleği atlayarak yeniden yükle.
      (function () {
        var KEY = 'ayetanla-chunk-reload';
        function reloadOnce() {
          try {
            if (sessionStorage.getItem(KEY)) return;
            sessionStorage.setItem(KEY, '1');
          } catch (error) {
            // gizli modda sessionStorage kapalı olabilir
          }
          var url = location.pathname + location.search;
          url += (url.indexOf('?') === -1 ? '?' : '&') + 'v=' + Date.now();
          location.replace(url);
        }
        window.addEventListener(
          'error',
          function (event) {
            var target = event.target;
            if (target && target.tagName === 'SCRIPT') reloadOnce();
          },
          true,
        );
        window.addEventListener('unhandledrejection', function (event) {
          var reason = event.reason && (event.reason.message || String(event.reason));
          if (
            reason &&
            /Loading chunk|dynamically imported module|Importing a module script failed/i.test(
              reason,
            )
          ) {
            reloadOnce();
          }
        });
        window.addEventListener('load', function () {
          setTimeout(function () {
            try {
              sessionStorage.removeItem(KEY);
            } catch (error) {
              // yok say
            }
          }, 5000);
        });

        // JavaScript hiç çalışmazsa boş ekran yerine anlaşılır bir mesaj göster.
        function showFallback() {
          var root = document.getElementById('root');
          if (!root || root.childElementCount > 0) return;
          if (document.getElementById('ayetanla-boot-fallback')) return;
          var box = document.createElement('div');
          box.id = 'ayetanla-boot-fallback';
          box.setAttribute(
            'style',
            'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;background:#F5F8FF;color:#14213D;font-family:system-ui,-apple-system,Segoe UI,sans-serif',
          );
          box.innerHTML =
            '<div style="font-size:20px;font-weight:800">Ayetanla yüklenemedi</div>' +
            '<div style="font-size:13px;color:#566381;max-width:320px">İnternet bağlantınızı kontrol edip tekrar deneyin. Sorun sürerse tarayıcıyı kapatıp yeniden açın.</div>' +
            '<button id="ayetanla-boot-retry" style="margin-top:8px;padding:12px 24px;border:0;border-radius:12px;background:#2563EB;color:#fff;font-weight:700;font-size:14px">Yenile</button>';
          document.body.appendChild(box);
          var button = document.getElementById('ayetanla-boot-retry');
          if (button) button.onclick = function () { location.reload(); };
        }
        setTimeout(showFallback, 20000);
        setInterval(function () {
          var box = document.getElementById('ayetanla-boot-fallback');
          var root = document.getElementById('root');
          if (box && root && root.childElementCount > 0) box.remove();
        }, 2000);
      })();
    </script>`;

const webPolish = `
    <meta name="theme-color" content="#F5F8FF" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <style id="ayetanla-web-polish">
      html,
      body {
        background-color: #F5F8FF;
        height: 100%;
        height: 100dvh;
        overscroll-behavior: none;
        -webkit-tap-highlight-color: transparent;
      }
      #root {
        background-color: #F5F8FF;
        height: 100%;
        height: 100dvh;
        padding-top: env(safe-area-inset-top);
        padding-bottom: env(safe-area-inset-bottom);
        padding-left: env(safe-area-inset-left);
        padding-right: env(safe-area-inset-right);
        box-sizing: border-box;
      }
      input:focus {
        outline: none;
      }
      html.ayetanla-dark,
      html.ayetanla-dark body,
      html.ayetanla-dark #root {
        background-color: #0E1526;
        color-scheme: dark;
      }
    </style>
    <script>
      // Gece modu: JS yüklenmeden önce zemini koyulaştır ki açık renk yanıp sönmesin.
      (function () {
        try {
          var mode = localStorage.getItem('ayetanla-theme');
          var dark = mode === 'dark' || (mode !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
          if (dark) document.documentElement.className += ' ayetanla-dark';
        } catch (error) {
          // localStorage kapalıysa açık tema
        }
      })();
    </script>`;

const SPA_ROUTES = ['read', 'context', 'quiz', 'settings', 'cards', 'deck', 'words', 'roots', 'functions', 'review', 'familiar', 'intro', 'day-done', 'practice'];

let html = await readFile(indexPath, 'utf8');
let changed = false;

if (html.includes('<html lang="en">')) {
  html = html.replace('<html lang="en">', '<html lang="tr">');
  changed = true;
}

if (html.includes('name="viewport"') && !html.includes('viewport-fit=cover')) {
  html = html.replace(
    /(<meta\s+name="viewport"\s+content="[^"]*)"/,
    '$1, viewport-fit=cover"',
  );
  changed = true;
}

if (!html.includes('ayetanla-web-polish')) {
  if (!html.includes('</head>')) {
    throw new Error('index.html içinde </head> bulunamadı.');
  }
  html = html.replace('</head>', `${webPolish}\n  </head>`);
  changed = true;
}

if (!html.includes('ayetanla-chunk-reload')) {
  if (!html.includes('</head>')) {
    throw new Error('index.html içinde </head> bulunamadı.');
  }
  html = html.replace('</head>', `${guard}\n  </head>`);
  changed = true;
}

if (changed) {
  await writeFile(indexPath, html);
}

await copyFile(indexPath, path.join(dist, '404.html'));
for (const route of SPA_ROUTES) {
  await copyFile(indexPath, path.join(dist, `${route}.html`));
}
await writeFile(path.join(dist, '.nojekyll'), '');

console.log(`Web çıktısı hazır: ${dist}`);
