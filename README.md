# Suffa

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

## Web dağıtımı

`main` dalına yapılan her push, GitHub Actions ile web sürümünü derler ve GitHub Pages'e yayınlar (`.github/workflows/deploy-web.yml`).

- Alt yol: `app.json` içindeki `experiments.baseUrl` = `/suffa`
- SPA geri dönüşü: derlemede `dist/index.html` → `dist/404.html`
- Jekyll kapalı: `dist/.nojekyll`

## Yapı

- `src/app/` — Expo Router ekranları
- `src/db.ts` — SQLite şeması, kart/tekrar, soru üreticileri, günlük görev
- `src/screens/` — ekran bileşenleri
- `src/stages.ts` — kademe tanımları
- `assets/db/content.db` — paketlenmiş içerik veritabanı
