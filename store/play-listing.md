# Ayetanla · Google Play mağaza bilgileri

Play Console'a girilecek metinler ve formların cevapları. Görseller bu klasörde:

| Dosya | Play Console alanı | Ölçü |
|---|---|---|
| `play-icon-512.png` | Uygulama simgesi | 512×512 PNG |
| `play-feature-graphic.png` | Öne çıkan grafik | 1024×500 PNG (saydamlık yok) |
| `screenshots/*.png` | Telefon ekran görüntüleri (6 adet; Play en az 2 istiyor) | 1080×2160 PNG (1:2) |

Simge ve öne çıkan grafik `AYETANLA_STORE_DIR=store swift scripts/render-icons.swift assets` ile yeniden üretilir. Ekran görüntüleri (Bugün, kart, Âyette bul, Pratik, Oku, Kartlarım) web sürümünden gündüz temasında ve Türkçe alınır: `npx expo start --web --port 8081` açıkken `node scripts/store-shots.mjs store/screenshots`.

## Temel bilgiler

- **Uygulama adı:** Ayetanla
- **Paket adı:** `app.ayetanla.quran` (Play'e ilk yüklemeden sonra değiştirilemez)
- **Varsayılan dil:** Türkçe (tr-TR); ikinci dil olarak İngilizce (en-US) eklenebilir
- **Uygulama mı, oyun mu:** Uygulama
- **Ücretli mi:** Ücretsiz (veri kaynaklarının şartları gereği ücretsiz ve reklamsız kalmalı)
- **Kategori:** Eğitim
- **Etiketler:** Eğitim, Dil öğrenme, Din
- **İletişim e-postası:** (zorunlu; Play'de herkese açık görünür — senin seçeceğin bir adres)
- **Web sitesi:** https://ugur-er.github.io/ayetanla/
- **Gizlilik politikası:** https://ugur-er.github.io/ayetanla/privacy.html

## Türkçe (tr-TR)

**Kısa açıklama** (en fazla 80 karakter):

> Kur'an'ı okuyabiliyorsun; şimdi anla. En sık geçen kelimelerle âyetleri öğren.

**Tam açıklama** (en fazla 4000 karakter):

> Kur'an'ı okuyabiliyor ama okuduğunu anlamıyor musun? Ayetanla, Kur'an'da en sık geçen kelimeleri sana her gün birkaç dakikada öğretir. En sık geçen 100 kelime, metnin yarıdan fazlasını oluşturur; oradan başlarsın.
>
> TEK DÜĞMEYLE GÜNLÜK ÇALIŞMA
> • Uygulamayı aç, "Başla"ya bas: tekrarın, yeni kelimelerin ve kısa bir âyet turu sırayla gelir.
> • Kartta kelimeyi gör, anlamını hatırla, "Bildim" ya da "Bilemedim" de. Gerisini Ayetanla ayarlar.
> • Her kelime, unutmaya başlayacağın zamanda yeniden karşına çıkar.
> • Günde kaç yeni kelime öğreneceğini sen seçersin.
>
> KELİMEYİ ÂYETTE ÖĞREN
> • Her kelime, geçtiği gerçek bir âyet ve mealiyle birlikte gelir.
> • Kelime âyette, karşılığı da çoğunlukla mealde vurgulanır; anlamını yerinde görürsün.
>
> PRATİK YAP
> • Âyette bul: âyetteki ya da mealdeki boşluğu doğru kelimeyle doldur.
> • Kök ailesi: aynı kökten gelen kelimeleri birlikte öğren.
> • Edatlar: küçük kelimelerin ve zamirlerin âyetteki görevini öğren.
> • Quiz: öğrendiklerini hızlıca sına.
> • Türkçeden tanıdıklar: kitap, kalp, cennet gibi zaten bildiğin kelimeleri işaretle, bir adım önde başla.
>
> OKU
> • İstediğin sûreyi Arapça metni ve mealiyle oku.
> • Bilmediğin kelimeye dokun: anlamını gör, tek dokunuşla kartlarına ekle.
> • Dilersen kelime kelime karşılıkları âyetin altında aç.
>
> İLERLEMENİ GÖR
> • Kaç kelimeye başladığını, kaçını öğrendiğini ve bunların Kur'an metninin ne kadarını karşıladığını ana sayfada gör.
> • İlk 100 kelimeyle başla; hazır olunca 500'e, 1.500'e ya da tüm kelimelere geç.
>
> KUR'AN YAZISI
> • Varsayılan yazı, Türkiye'de basılan mushafların imlâsı ve Muhammet Abay'ın Abay hattıdır.
> • İstersen "Bilgisayar hattı"na (Osmanî imlâ) geçebilirsin.
>
> ÜCRETSİZ VE SADE
> • Reklam yok, hesap yok, takip yok. İlerlemen yalnızca kendi cihazında saklanır.
> • İnternetsiz çalışır; bütün içerik uygulamayla birlikte gelir.
> • Gündüz ve gece görünümü, Türkçe ve İngilizce arayüz.
>
> Kaynaklar: Tanzil Project, Diyanet Kur'an Platformu metni, Abay Quran Text ve Abay hattı (Muhammet Abay), Türkiye Diyanet Vakfı meali, Saheeh International, Quranic Arabic Corpus, QuranicWords, Greentech Apps Foundation, quran.com, Vikisözlük. Ayrıntılar uygulamadaki Ayarlar > Kaynaklar bölümünde.

## English (en-US)

**Short description:**

> You can read the Quran; now understand it. Learn its most frequent words.

**Full description:**

> Can you read the Quran but not understand it yet? Ayetanla teaches you its most frequent words in a few minutes a day. The 100 most frequent words make up more than half of the text, and that is where you start.
>
> ONE BUTTON A DAY
> • Open the app and press Start: your reviews, new words and a short verse round follow in order.
> • See the word, recall its meaning, then choose whether you knew it or not. Ayetanla handles the rest.
> • Each word comes back just as you are about to forget it.
> • You choose how many new words to learn each day.
>
> LEARN WORDS IN VERSES
> • Every word comes with a real verse and its translation.
> • The word is highlighted in the verse and, in most cases, in the translation too.
>
> PRACTICE
> • Find in the verse: fill the blank in the verse or in its translation.
> • Root family: learn words from the same root together.
> • Particles: learn what small words and pronouns do in a verse.
> • Quiz: quickly test what you have learned.
>
> READ
> • Read any surah with its Arabic text and translation.
> • Tap a word to see its meaning and add it to your cards.
> • Turn on word-by-word meanings whenever you want them.
>
> SEE YOUR PROGRESS
> • See how many words you have started and learned, and how much of the Quran's text they cover.
> • Start with the first 100 words, then move on to 500, 1,500 or all of them.
>
> FREE AND SIMPLE
> • No ads, no account, no tracking. Your progress stays on your device.
> • Works offline; all content ships with the app.
> • Light and dark mode, Turkish and English interface.

## Uygulama içeriği formları (Play Console > Politika > Uygulama içeriği)

- **Gizlilik politikası:** yukarıdaki adres.
- **Reklamlar:** Hayır, reklam içermiyor.
- **Uygulama erişimi:** Tüm işlevler herhangi bir giriş ya da özel erişim gerekmeden kullanılabilir.
- **İçerik derecelendirmesi (IARC anketi):** Kategori "Referans, haber veya eğitim". Şiddet, cinsellik, küfür, uyuşturucu, kumar yok; kullanıcılar arası iletişim ve kullanıcı içeriği paylaşımı yok; konum paylaşımı yok; dijital satın alma yok.
- **Hedef kitle ve içerik:** Önerim: 13 yaş ve üzeri. 13 yaş altını seçmek de mümkün, ama o zaman Google Play'in Aileler politikası uygulanır ve inceleme daha uzun sürer.
- **Veri güvenliği:**
  - Uygulama, gerekli kullanıcı veri türlerinden herhangi birini topluyor veya paylaşıyor mu? **Hayır.**
  - (Bu cevapla form biter; "veri toplanmıyor" etiketi gösterilir.)
  - Android'in kendi otomatik yedeklemesi (`allowBackup`) Google'ın tanımına göre "toplama" sayılmaz; gizlilik sayfasında ayrıca açıklandı.
- **İzinler:** Derlemede yalnızca İnternet izni kalır; Expo'nun varsayılan olarak eklediği diğer üstte gösterme, dosya okuma/yazma ve titreşim izinleri `app.json` > `android.blockedPermissions` ile kaldırıldı.
- **Haber uygulaması / Sağlık / Finans / Devlet uygulaması:** Hayır.

## Yayın akışı

1. Play Console'da uygulamayı oluştur (yukarıdaki bilgiler).
2. Uygulama imzalama: Play App Signing'de **"Use existing app signing key"** seçeneğiyle mevcut Ayetanla anahtarını yükle. Böylece GitHub'dan APK kuranlar Play sürümüne verilerini kaybetmeden geçebilir. (Google'ın yeni anahtar oluşturmasını seçersen, APK kullanıcılarının uygulamayı silip Play'den yeniden kurması gerekir.)
3. AAB üret: `gh workflow run android-apk.yml -f target=play` → çalıştırmanın "Artifacts" bölümünden `ayetanla.aab`.
4. **Kapalı test:** AAB'yi kapalı test kanalına yükle, en az 12 test kullanıcısını ekle; 14 gün boyunca katılımda kalsınlar.
5. 14 gün dolunca Play Console'dan üretim erişimi iste, ardından üretim sürümünü yayınla.
