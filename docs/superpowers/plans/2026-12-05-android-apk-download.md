# Android APK İndirme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `main`'e her push'ta imzalı APK derleyip GitHub Releases'e `suffa.apk` olarak yüklemek ve web Ayarlar ekranından indirilebilir kılmak.

**Architecture:** GitHub Actions `expo prebuild` + Gradle ile release APK derler. İmza, ortam değişkenlerini okuyan bir config plugin ile eklenir; versionCode `app.config.js` ile çalıştırma numarasından gelir. Ayarlar ekranı web'de sabit "latest" indirme adresine giden bir kart gösterir.

**Tech Stack:** Expo SDK 58 (CNG), expo/config-plugins, GitHub Actions (JDK 17, Node 22), gh CLI, openssl.

**Spec:** `docs/superpowers/specs/2026-12-05-android-apk-download-design.md`

## Global Constraints
- İndirme adresi: `https://github.com/ugur-er/suffa/releases/latest/download/suffa.apk`
- Mimariler: `arm64-v8a,armeabi-v7a`
- `android/` elle düzenlenmez ve commit edilmez; paket eklenirse `npx expo install`.
- Anahtar ve şifresi repoya girmez; yedek `../android-signing/` (repo dışı).
- Bitti saymadan önce `npx expo lint` ve `npx tsc --noEmit`.

## Review Focus
- Secrets yokken (fork/yerel derleme) plugin debug imzasına düşmeli, derleme kırılmamalı.
- Release henüz yokken buton 404 sayfasına gider: ilk APK yayınlanmadan buton canlıya çıkmamalı (önce iş akışı, sonra UI aynı push'ta; ilk derleme web'den ~10 dk sonra hazır olur — kabul edilen kısa pencere).
- iPadOS 13+ masaüstü UA'sı ("Macintosh" + dokunmatik) iOS sayılmalı.
- Native Android uygulamasında kart görünmemeli.
- Yeni APK eskisinin üzerine kurulmalı: versionCode her derlemede artmalı, imza sabit olmalı (`apksigner verify --print-certs` ile kontrol).

---

### Task 1: İmza anahtarı ve GitHub Secrets
**Files:** Create (repo dışı): `../android-signing/suffa-release.p12`, `../android-signing/README.txt`
- [ ] openssl ile RSA 2048, 10000 gün geçerli, alias `suffa`, rastgele şifreli PKCS12 (`-keypbe/-certpbe PBE-SHA1-3DES -macalg sha1`).
- [ ] `gh secret set` ile `SUFFA_KEYSTORE_BASE64`, `SUFFA_KEYSTORE_PASSWORD`, `SUFFA_KEY_ALIAS`.
- [ ] Doğrula: `gh secret list` üç secret'ı gösterir.

### Task 2: Release imzası ve versionCode
**Files:** Create `plugins/withReleaseSigning.js`, `app.config.js`; Modify `app.json` (plugin kaydı yok — app.config.js ekler).
**Interfaces:** Produces env: `SUFFA_KEYSTORE_PATH`, `SUFFA_KEYSTORE_PASSWORD`, `SUFFA_KEY_ALIAS`, `SUFFA_VERSION_CODE`.
- [ ] `withReleaseSigning(config)`: `withAppBuildGradle` ile `signingConfigs { … }` içine env'den okunan `release` ekler; release buildType'ta `signingConfigs.debug` → `System.getenv('SUFFA_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug`. Desen bulunamazsa hata fırlatır.
- [ ] `app.config.js`: app.json'ı genişletir, `android.versionCode = Number(SUFFA_VERSION_CODE) || 1`, plugin'i ekler.
- [ ] Doğrula: `npx expo config --type prebuild` versionCode/plugin'i gösterir; `npx expo prebuild --platform android --no-install` sonrası build.gradle'da release imzası var; `android/` ve package.json değişikliği geri alınır.

### Task 3: APK iş akışı
**Files:** Create `.github/workflows/android-apk.yml`
- [ ] Tetik: push `main` (paths: `src/**`, `assets/**`, `app.json`, `app.config.js`, `plugins/**`, `package*.json`, iş akışı) + `workflow_dispatch`; `permissions: contents: write`; concurrency `android-apk`.
- [ ] Adımlar: checkout → setup-java 17 temurin (gradle cache) → setup-node 22 (npm cache) → `npm ci` → prebuild → keystore'u base64'ten çöz → `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a` → `apksigner verify --print-certs` → `gh release create android-${{ github.run_number }} suffa.apk --latest`.
- [ ] Doğrula: push sonrası çalışma başarılı, `releases/latest/download/suffa.apk` 200 ve imza sertifikası alias `suffa`'ya ait.

### Task 4: Ayarlar'da indirme kartı
**Files:** Create `src/app-download.ts`; Modify `src/screens/SettingsScreen.tsx`, `src/i18n.tsx`, `README.md`
**Interfaces:** Produces `ANDROID_APK_URL: string`, `apkDownloadMode(): 'hidden' | 'ios' | 'download'`.
- [ ] `apkDownloadMode`: native → `hidden`; web iOS/iPadOS → `ios`; diğer web → `download`.
- [ ] Ayarlar'da dil bölümünden sonra kart: başlık, açıklama, buton (`Linking.openURL(ANDROID_APK_URL)`), kurulum notu; iOS'ta yalnızca "yalnızca Android" notu.
- [ ] i18n (tr/en): `settings_android_title`, `settings_android_body`, `settings_android_button`, `settings_android_install_note`, `settings_android_ios_note`.
- [ ] Doğrula: lint + tsc temiz; web derlemesinde kart görünür ve buton doğru adresi açar.
