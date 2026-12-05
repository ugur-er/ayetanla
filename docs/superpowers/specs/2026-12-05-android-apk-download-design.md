# Android APK indirme — kısa tasarım

**Amaç:** Web sitesini kullanan Android kullanıcıları, Ayarlar ekranındaki bir
butonla Suffa'nın APK'sını indirip uygulamayı telefonlarına kurabilsin.

**Hedefler**
- `main`'e her push'ta imzalı bir APK otomatik derlensin ve yayınlansın.
- İndirme adresi sabit kalsın: `releases/latest/download/suffa.apk`.
- Yeni APK eskisinin üzerine kurulabilsin (aynı imza, artan versionCode).

**Hedef dışı:** Play Store yayını, iOS uygulaması, uygulama içi otomatik
güncelleme.

**Anti-hedef:** Herkese açık bir anahtarla imzalamak (sahte güncelleme
riski); anahtarın kaybolması (kullanıcılar ilerlemesini kaybeder).

## Yaklaşımlar
1. **GitHub Actions + kendi imza anahtarımız (seçilen).** Expo prebuild +
   Gradle ile derlenir, anahtar GitHub Secrets'ta durur, APK GitHub
   Releases'e yüklenir. Ücretsiz, hesap gerektirmez; anahtarın yedeği
   saklanmalıdır.
2. Expo şablonundaki herkese açık debug anahtarı: kurulumsuz ama güvensiz.
3. EAS Build: Expo hesabı girişi ister, dosya yine ayrıca barındırılmalı.

## Kararlar
- İş akışı: `.github/workflows/android-apk.yml`; push (`main`) ve elle
  tetikleme. JDK 17, Node 22, yalnızca `arm64-v8a, armeabi-v7a` mimarileri.
- İmza: `plugins/withReleaseSigning.js` config plugin'i release yapısına
  ortam değişkenlerinden okunan imzayı ekler; değişkenler yoksa (yerel
  derleme) debug imzasına düşer. `android/` elle düzenlenmez.
- Sürüm: `app.config.js` `SUFFA_VERSION_CODE` (çalıştırma numarası) ile
  `android.versionCode`'u artırır.
- Yayın: her derleme `android-<n>` etiketli bir release oluşturur ve
  "latest" olarak işaretlenir; asset adı `suffa.apk`. İş akışı imzayı
  `apksigner verify` ile doğrular.
- Ayarlar: yalnızca web'de "Android uygulaması" kartı. iPhone/iPad'de buton
  yerine "yalnızca Android" notu. Native uygulamada gizli. Buton APK
  adresini yeni sekmede açar; altında "bilinmeyen kaynaklar" kurulum notu.
- Anahtar yedeği repo dışında, kullanıcının proje klasöründe
  `android-signing/` altında durur.

## Kurucuya kalanlar
Kart metinleri, ikon seçimi ve README'ye eklenecek kısa not.
