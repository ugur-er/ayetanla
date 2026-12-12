# Ayetanla · Sade tasarım (yeniden tasarım)

Tarih: 11 Aralık 2026 · Durum: onaya sunuldu
Görsel taslaklar: `.superpowers/brainstorm/1369-1797013077/content/` (`bugun-yazi-tipi.html`, `tanitim-kart-pratik.html`)

## Amaç ve neden

Kapalı testteki kullanıcılardan çok sayıda "arayüz çok karışık, çok fazla yazı var" yorumu geldi. Hedef: kullanıcı uygulamayı açtığında **ne yapacağını hemen anlasın, günlük görevini yapsın ve mutlu ayrılsın.** Uygulamanın yetenekleri (kartlar, Bağlam, Kök Ailesi, Edatlar, Quiz, Oku, Tüm kelimeler, Tanıdık kelimeler, tekrar sistemi) **aynı kalır**; değişen, sunuluşudur.

Bugünkü durum:
- İlk açılışta 3 adımlı kurulum (dil, günlük hedef, kademe) + **12 sayfalık tanıtım**.
- Bugün ekranında ~12 bölüm: 4 adımlı görev listesi, üç günlük döngü açıklaması, görev ilerlemesi, kademe yolu, 2 istatistik kutusu, açıklamalı metin kapsamı, edatlar bölümü, tanıdık kelimeler, Kartlarım/Bağlam/Kök Ailesi kısayolları, günün kelimesi, okumaya devam.
- Tur ekranları (Bağlam, Kök Ailesi, Edatlar) başlamadan önce paragraf + numaralı adımlarla açılıyor.
- Kart tekrarında 5 düğme: Öğrendim, Tekrar (1 dk), Zor, İyi, Kolay — aralık yazılarıyla.
- Bütün gövde metni eş aralıklı IBM Plex Mono.

## Hedefler

1. **Tek düğmeli gün:** Bugün ekranında ilerleme halkası ve tek büyük düğme; düğme günün adımlarını sırayla açar.
2. **Az yazı:** Her ekranda en fazla bir kısa açıklama cümlesi. Açıklama paragrafları, numaralı adım listeleri kalkar.
3. **Kısa, resimli tanıtım:** 3 sayfa, her sayfada bir resim + bir başlık + bir cümle. Kurulum soruları kalkar.
4. **İki düğmeli tekrar:** Bilemedim / Bildim.
5. **Yenilenmiş görünüm:** Gövde yazı tipi Inter; daha ferah boşluklar, daha yumuşak kartlar.

## Hedef olmayanlar

- Yeni öğrenme yöntemi eklemek (cümle kurma yöntemi ertelendi, bu işin parçası değil).
- İçerik veritabanını, meal vurgularını, tekrar algoritmasının kendisini (FSRS) değiştirmek.
- iOS sürümü, mağaza ekran görüntülerinin yenilenmesi (iş bitince ayrıca ele alınacak).
- Arapça yazı tipini (Abay / Bilgisayar hattı) değiştirmek.

## Asla olmaması gerekenler (anti-hedefler)

- Mevcut kullanıcıların kartları, tekrar geçmişi, serisi veya ayarları kaybolmamalı ya da sıfırlanmamalı.
- Bir yetenek "sadeleşme" uğruna bulunamaz hâle gelmemeli; her özelliğe en fazla iki dokunuşla ulaşılmalı.
- Açıklama metinleri başka bir yere taşınıp yine yığılmamalı.
- Arapça vurguda `fontFamily` değişimi kullanılmamalı (Abay hattında harfleri koparır); kalınlık `fontWeight: '700'` ile verilir.

## Kısıtlar

- Expo SDK 58, React Native 0.88, expo-router; mevcut proje yapısı korunur. Route olmayan kod `src/app/` dışında kalır (CLAUDE.md).
- Paket eklemek için yalnızca `npx expo install <paket>`.
- İş bitmeden `npx expo lint`, `npx tsc --noEmit` ve `npm run check:content` temiz olmalı.
- Web sürümü (GitHub Pages, `scripts/prepare-web.mjs` içindeki `SPA_ROUTES`) yeni route'ları da tanımalı.
- Android kenardan kenara çizim: her ekran üst/alt güvenli alanı (safe area) korumalı (son düzeltmedeki desen).
- APK/AAB yalnızca kullanıcı isteyince derlenir; yayın (commit + push) kullanıcının "Yayına al" onayıyla.
- Türkçe ve İngilizce arayüz metinleri birlikte güncellenir (`src/i18n.tsx`, `check:content` iki dilin eşliğini denetler).

## Yaklaşımlar

Ana ekran yapısı için:
- **A · Tek düğmeli gün (seçildi):** halka + tek düğme; turlar ayrı bir Pratik sekmesinde. En kolay kullanım; tur seçmek isteyen bir dokunuş fazla yapar.
- B · Sade pano: görev adımları üç büyük kart, altında kısayollar. Kontrol kullanıcıda ama ekranda yine birden çok seçim var.

Görünüm için:
- 1 · Yalnızca yapıyı sadeleştir, görünüm aynı kalsın. Hızlı ve düşük riskli.
- **2 · Yapıyı sadeleştir ve görünümü yenile (seçildi):** gövde yazı tipi Inter, ferah boşluk ve yumuşak kartlar. Daha modern ve okunaklı; iş daha büyük.

Yazı tipi: Inter, Nunito ve DM Sans taslakta karşılaştırıldı; **Inter seçildi**.

## Tasarım

### 1. Görsel dil

- Gövde yazı tipi **Inter** (400, 500, 600, 700, 800; italik okunuş için Inter italik varsa o, yoksa 400 + `fontStyle: 'italic'`). `fonts` belirteçleri (`regular`, `medium`, `semibold`, `bold`, `italic`, `boldItalic`) Inter'e çevrilir; `display` (Montserrat ExtraBold) logo ve büyük başlıklarda kalır. IBM Plex Mono paketi kullanılmaz hâle gelince kaldırılır.
- Renk paleti: **mavi + sıcak sarı, çok açık mavi zemin** (12 Aralık 2026'da üç aday arasından seçildi; önce turkuaz + altın denendi, sonra maviye dönüldü). Doğru cevap yeşil, yanlış kırmızı. Renkler `src/palette.ts` içinde; yazı/zemin kontrastı en az 4,5 (`tests/palette.test.mjs`). Simge ve mağaza grafiği aynı renklerle `scripts/render-icons.swift` ile üretilir.
- Boşluk ve köşeler büyür: kart köşeleri ~18–22, ekran kenar boşluğu ~20, bölümler arası boşluk artar; kartlarda ince kenarlık yerine yüzey rengi farkı tercih edilir.
- Yazı boyları: ekran başlığı büyük ve tek; ikincil metin tek satır, soluk renk.
- Ayrıntı ölçüler kurucuya bırakılmıştır; ölçüt taslaklardaki görünüm.

### 2. Sekmeler

`Bugün · Oku · Pratik · Kartlarım · Ayarlar`. **Quiz sekmesi kalkar, yerine Pratik gelir.** Quiz bir yığın (stack) ekranı olur (Bağlam'ın önceki taşınmasıyla aynı desen: `quiz.tsx` `(tabs)` dışına alınır, `/quiz` adresi aynı kalır). "Âyette bul" yalnızca görünen addır; `/context` adresi değişmez. Yeni Pratik sekmesinin route'u `scripts/prepare-web.mjs` içindeki `SPA_ROUTES`'a eklenir.

### 3. Bugün ekranı

Yukarıdan aşağı (taslak: `bugun-yazi-tipi.html`, A):
- Logo + 🔥 seri rozeti; altında tek satır selam ve günün durumu ("Bugün 3 adımın var", "Gün tamam 🎉").
- **İlerleme halkası**: tamamlanan adım / toplam adım.
- **Tek büyük düğme**: "Başla" → "Devam et" → (gün bitince) "Bir tur daha" ya da gizlenir. Altında tek satır: sıradaki adım ve tahmini süre ("10 yeni kelime · ~5 dk").
- **Üç küçük adım çipi**: Tekrar · Yeni kelime · Âyet turu (tamamlananda ✓). Çipler bilgi amaçlıdır; dokununca ilgili adım açılabilir. Halka bu üç adımı ayrı sayar (tekrar ve yeni kelime aynı oturumda çalışılsa da; bugünkü `stepStates` mantığı gibi); hedefi 0 olan adım gösterilmez.
- **Okumaya devam** tek satırı (son okunan sûre/âyet).
- Kalkanlar: üç günlük döngü açıklaması, kademe yolu, istatistik kutuları, metin kapsamı, edatlar bölümü, tanıdık kelimeler, kısayol kartları, günün kelimesi. Bunlar Kartlarım ve Pratik sekmelerine taşınır (aşağıda).

**Günün akışı (tek düğme):**
1. **Tekrar + yeni kelimeler** — bugünkü tekrar ekranı (sırası gelen kartlar + günlük hedef kadar yeni kelime aynı oturumda). Mevcut `getDailyQuest` sayaçları korunur.
2. **Âyet turu** — günün pekiştirme turu (`bonusKindFor`, bugünkü kod: Âyette bul ya da Edatlar; Kök Ailesi üç günlük döngünün ek turudur). Günlük akıştan (`quest=1`) açıldığında turun **açılış ekranı atlanır**, tur doğrudan başlar (Âyette bul için varsayılan yön: Arapça boşluk). Tur soru üretemezse (`noWords`) açılış ekranına düşer.
3. **Gün tamam ekranı** — kısa bir kutlama (🎉, seri, bugün kaç kelime çalışıldı) ve "Ana ekrana dön". Üç günlük döngünün ek turu (`questExtraFor`: Kök Ailesi / Quiz) burada isteğe bağlı **"Bir tur daha?"** olarak önerilir.

Düğme her basışta sıradaki tamamlanmamış adımı açar; bir adım bitince kullanıcı ana ekrana değil doğrudan sonraki adıma geçer (her adımın sonunda "Devam" ile). Halka ve "Gün tamam" durumu, ek tur (extra) hariç tutularak hesaplanır: **gün tamam = tekrar + yeni + âyet turu**. Serinin hesabı (`minDone`, `computeStreak`) değişmez.

Çalışılacak kelime kalmadığında (tekrar 0, yeni 0) halka yalnızca âyet turunu sayar; düğme doğrudan ona gider.

### 4. Tanıtım ve ilk açılış

- **Kurulum adımları (OnboardingScreen) kalkar.** Uygulama varsayılanlarla açılır: günlük hedef 10, kademe İlk 100; arayüz dili **yalnızca ilk kurulumda** (hiç ayar kaydı yokken) cihaz diline göre seçilip kaydedilir (Türkçe cihazda Türkçe, diğerlerinde İngilizce; `Intl` yeterli). Mevcut kullanıcılarda dil ayarı kayıtlı olmayabilir (Türkçe varsayılan olduğu için); onların dili değişmemeli. Hepsi Ayarlar'dan değiştirilebilir.
- **Tanıtım 3 sayfa** (taslak: `tanitim-kart-pratik.html`, üst satır), sağ üstte "Geç":
  1. "En sık geçen kelimelerle başla" — resim: üst üste kartlar, en üstte قَالَ · demek.
  2. "Kelimeyi âyette gör" — resim: Arapçası yeşil, mealdeki karşılığı kalın bir âyet.
  3. "Her gün 5 dakika" — resim: 🔥 ve dolan gün takvimi; düğme "Başla".
- Resimler görsel dosyası değil, uygulamanın kendi bileşenlerinden çizilir (gece/gündüz ve iki dilde net kalsın diye).
- Ayarlar'daki "Tanıtımı izle" yeni tanıtımı açar.
- Mevcut kullanıcılar: `onboarded`/`introSeen` zaten doğruysa hiçbir şey sorulmaz, doğrudan yeni Bugün ekranı açılır.

### 5. Kart tekrarı

- Kart çevrilince iki düğme: **✗ Bilemedim** (FSRS `Again`) ve **✓ Bildim** (FSRS `Good`). `Hard`/`Easy` ve aralık yazıları ("1 dk", "8 gün") kalkar.
- "Öğrendim" düğmesi, iki düğmenin üstünde küçük bir bağlantıya dönüşür: **"Bu kelimeyi zaten biliyorum"** (aynı `markLearned` işlevi).
- Kartta: Arapça kelime, okunuş, anlam; altında örnek âyet ve meal (karşılık kalın). Kart arkasındaki diğer etiketler (ör. "100 · Müfredat kademesi") kalkar ya da tek soluk satıra iner.
- Üstte ince ilerleme çubuğu ve "4/10".

### 6. Pratik sekmesi

(taslak: `tanitim-kart-pratik.html`, sağ alt) Başlık "Pratik", alt satır "Ne çalışmak istersin?". 2×2 büyük kutu: **Âyette bul** (bugünkü "Bağlamdan Bul"; ad her yerde "Âyette bul" olur), **Kök ailesi**, **Edatlar** (alt satırda öğrenilen/toplam, ör. "0/60"), **Quiz**. Altında geniş şerit: **Türkçeden tanıdıklar** ("21 kelimeyi zaten biliyorsun"); varsa **Günün kelimesi** şeridi.

Pratik'ten açılan turlar kendi sade açılış ekranlarını gösterir: başlık + **tek cümle** + (Âyette bul için) iki yön düğmesi + "Başla". Numaralı adım listeleri ve paragraflar kalkar. Quiz'in seviye sınavları (Meydan okuma: İlk 100 / İlk 500) kaybolmaz; Quiz açılışında ikincil, sade bir seçenek olarak kalır.

### 7. Kartlarım sekmesi

Mevcut liste ve "Tüm kelimeler" girişi kalır. Üste kompakt bir **İlerleme** şeridi eklenir: öğrenilen kelime sayısı, kademe ilerleme çubuğu (ör. "İlk 100 · 12/65"), metin kapsamı yüzdesi (tek satır, açıklamasız). Bugün ekranından kalkan istatistikler buraya taşınır.

### 8. Diğer ekranlar

Oku, Ayarlar, Tüm kelimeler, Edat tablosu, Quiz, Kök Ailesi ve Âyette bul turları: yetenek aynı; yazı tipi/boşluk yenilenir, açıklama metinleri tek satıra iner. Ayarlar'da her bölümün açıklama satırı yalnızca gerçekten gerekliyse kalır.

## Kurucuya bırakılanlar

- Tam ölçüler, bileşen ayrıştırması, animasyonlar (halkanın dolması, "Gün tamam" kutlaması sade tutulmalı).
- Tanıtım resimlerinin tam çizimi (taslağa sadık kalarak).
- Metinlerin son hâli (kısa, sıcak, tek cümle ilkesiyle; TR + EN).
- Kullanılmayan bileşenlerin, metinlerin ve paketlerin temizlenmesi.

## Doğrulama

- Her ekran web önizlemesinde telefon boyutunda (gece ve gündüz, TR ve EN) ve taklit edilmiş güvenli alanla kontrol edilir.
- Tek düğmeli günün akışı uçtan uca oynatılır: Başla → tekrar/yeni → âyet turu → Gün tamam; yeniden açılışta doğru adımdan devam.
- Mevcut bir kullanıcı verisiyle (kartlar, seri) açılışta veri kaybı olmadığı kontrol edilir.
- `npx expo lint`, `npx tsc --noEmit`, `npm run check:content` temiz.
