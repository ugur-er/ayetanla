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
        var KEY = 'suffa-chunk-reload';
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
          if (document.getElementById('suffa-boot-fallback')) return;
          var box = document.createElement('div');
          box.id = 'suffa-boot-fallback';
          box.setAttribute(
            'style',
            'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;background:#F7F3EA;color:#1C1917;font-family:system-ui,-apple-system,sans-serif',
          );
          box.innerHTML =
            '<div style="font-size:20px;font-weight:800">Suffa yüklenemedi</div>' +
            '<div style="font-size:13px;color:#57534E;max-width:320px">İnternet bağlantınızı kontrol edip tekrar deneyin. Sorun sürerse tarayıcıyı kapatıp yeniden açın.</div>' +
            '<button id="suffa-boot-retry" style="margin-top:8px;padding:12px 24px;border:0;border-radius:12px;background:#14532D;color:#fff;font-weight:700;font-size:14px">Yenile</button>';
          document.body.appendChild(box);
          var button = document.getElementById('suffa-boot-retry');
          if (button) button.onclick = function () { location.reload(); };
        }
        setTimeout(showFallback, 20000);
        setInterval(function () {
          var box = document.getElementById('suffa-boot-fallback');
          var root = document.getElementById('root');
          if (box && root && root.childElementCount > 0) box.remove();
        }, 2000);
      })();
    </script>`;

let html = await readFile(indexPath, 'utf8');
if (!html.includes('suffa-chunk-reload')) {
  if (!html.includes('</head>')) {
    throw new Error('index.html içinde </head> bulunamadı.');
  }
  html = html.replace('</head>', `${guard}\n  </head>`);
  await writeFile(indexPath, html);
}

await copyFile(indexPath, path.join(dist, '404.html'));
await writeFile(path.join(dist, '.nojekyll'), '');

console.log(`Web çıktısı hazır: ${dist}`);
