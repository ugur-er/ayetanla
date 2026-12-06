# Ayetanla

(Kod ve paket adlarında eski ad `suffa` korunur: `app.suffa.quran`, `suffa.db`, `/suffa` adresi.)

Kur'an Arapçasını okuyabilen ama anlamayan kişiler için ücretsiz kelime öğrenme uygulaması. Arapça her zaman harekeli gösterilir; arayüz Türkçe ve İngilizce'dir.

## Canlı sürüm (web)

**https://ugur-er.github.io/suffa/**

Web sürümü deneyseldir: içerik veritabanı (14 MB) ilk açılışta tarayıcıya indirilir ve SQLite/OPFS üzerinde saklanır. Android uygulaması birincil hedeftir.

## Yerel geliştirme

```bash
npx expo start          # Expo Go / geliştirme sunucusu
npx expo start --web    # tarayıcıda
npx tsc --noEmit        # tip kontrolü
npx eslint .            # lint
```

Android paketi için derleme kontrolü:

```bash
npx expo export --platform android
```

## Android APK

Android uygulaması: **https://github.com/ugur-er/suffa/releases/latest/download/suffa.apk**
(web sürümünde Ayarlar → Android uygulaması → APK indir).

APK otomatik derlenmez; değişiklikler toplanınca elle tetiklenir:

```bash
gh workflow run android-apk.yml
```

İş akışı (`.github/workflows/android-apk.yml`) imzalı bir release APK derler ve
`android-<n>` etiketli GitHub Release olarak yayınlar (en son sürüm "latest").
Web sürümü ise her push'ta otomatik yayınlanır.

- İmza: `plugins/withReleaseSigning.js`; anahtar GitHub Secrets'ta
  (`SUFFA_KEYSTORE_BASE64`, `SUFFA_KEYSTORE_PASSWORD`, `SUFFA_KEY_ALIAS`).
  Secrets yoksa (yerel derleme) Expo'nun debug imzası kullanılır.
- versionCode: `app.config.js`, CI çalıştırma numarası (`SUFFA_VERSION_CODE`).
- **Anahtarı kaybetme:** farklı anahtarla imzalanan APK eski kurulumun üzerine
  kurulamaz. Anahtarın yedeği repo dışında saklanır.

## Web dağıtımı

`main` dalına yapılan her push, GitHub Actions ile web sürümünü derler ve GitHub Pages'e yayınlar (`.github/workflows/deploy-web.yml`).

- Alt yol: `app.json` içindeki `experiments.baseUrl` = `/suffa`
- SPA geri dönüşü: `scripts/prepare-web.mjs` ile `dist/index.html` → `dist/404.html`
- Jekyll kapalı: `dist/.nojekyll`
- Eski önbellek koruması: yeni sürümde silinen JS parçaları için sayfa bir kez
  önbelleği atlayarak yenilenir; JavaScript hiç yüklenemezse boş ekran yerine
  "Ayetanla yüklenemedi" mesajı gösterilir.

### Web sorun giderme

- İlk açılışta 14 MB içerik indirilir; yavaş bağlantıda birkaç dakika sürebilir.
- Uygulamayı aynı anda iki sekmede açmak veritabanını kilitler. Diğer Ayetanla
  sekmelerini kapatıp sayfayı yenileyin.
- Gizli/özel sekmede yerel depolama kısıtlıdır; normal sekmede açın.
- Bozuk/yarım kalmış bir içerik kopyası algılanırsa uygulama veritabanını
  otomatik olarak silip yeniden içe aktarır (kullanıcı ilerlemesi kurtarılmaya
  çalışılır).

## Yapı

- `src/app/` — Expo Router ekranları
- `src/db.ts` — SQLite şeması, kart/tekrar, soru üreticileri, günlük görev
- `src/screens/` — ekran bileşenleri
- `src/stages.ts` — kademe tanımları
- `assets/db/content.db` — paketlenmiş içerik veritabanı
