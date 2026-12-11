# Sade Tasarım Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ayetanla'nın arayüzünü yetenekleri değiştirmeden sadeleştirmek: tek düğmeli gün, 3 sayfalık resimli tanıtım, iki düğmeli tekrar, Pratik sekmesi ve Inter yazı tipiyle yenilenmiş görünüm.

**Architecture:** Günün akışı ve ilk kurulum dili, React Native'e bağımlı olmayan saf bir modülde (`src/day-flow.ts`) toplanır ve Node'un yerleşik test koşucusuyla test edilir. Ekranlar mevcut dosyalarında yeniden yazılır; yeni ekranlar (Pratik, Gün tamam) `src/screens/` altında, ince route dosyaları `src/app/` altında durur. Görsel dil `src/theme.ts` belirteçleri ve `src/components/ui.tsx` bileşenleri üzerinden değişir.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, expo-sqlite, ts-fsrs, `@expo-google-fonts/inter`, Node 22 `node:test` (tip ayıklamalı).

**Spec:** `docs/superpowers/specs/2026-12-11-sade-tasarim-design.md` (taslaklar: `.superpowers/brainstorm/1369-1797013077/content/bugun-yazi-tipi.html`, `tanitim-kart-pratik.html`)

## Global Constraints

- Yetenekler aynı kalır; her özelliğe en fazla iki dokunuşla ulaşılır.
- Her ekranda en fazla bir kısa açıklama cümlesi; paragraf ve numaralı adım listesi yok.
- Gövde yazı tipi Inter; `fonts.display` (Montserrat ExtraBold) logo ve büyük başlıklarda kalır. Renk paleti değişmez.
- Arapça vurgu `fontWeight: '700'` ile verilir, Arapça metinde `fontFamily` değiştirilmez.
- Mevcut kullanıcının kartları, geçmişi, serisi ve ayarları (dil dâhil) değişmez.
- Paket eklemek: yalnızca `npx expo install <paket>`. Route olmayan kod `src/app/` dışında.
- Her metin TR ve EN birlikte (`src/i18n.tsx`); `npm run check:content` iki dilin eşliğini denetler.
- Her ekran üst/alt güvenli alanı korur (`SafeAreaView edges={['top']}` ya da `insets`).
- Yeni route'lar `scripts/prepare-web.mjs` içindeki `SPA_ROUTES`'a eklenir.
- **Commit ve push yalnızca kullanıcı "Yayına al" deyince.** Görevler commit adımı içermez; her görev doğrulamayla biter. APK/AAB yalnızca istenince derlenir.
- Her görevin sonunda: `npx expo lint` ve `npx tsc --noEmit` temiz.

## Review Focus

1. **Dil ayarı kayıtlı olmayan mevcut Türk kullanıcı** (ayar satırları var, `lang` satırı yok) İngilizce telefonda bile Türkçe görmeye devam etmeli → Task 1 `resolveLang` testi.
2. **Çalışılacak kelimesi olmayan gün** (tekrar 0, yeni 0): halka yalnızca âyet turunu saymalı, düğme doğrudan tura gitmeli → Task 1 `dayStepsFor` / `nextDayStep` testleri.
3. **Gün ortasında uygulamayı yeniden açma** (tekrar bitti, tur bitmedi): düğme tekrar ekranını değil âyet turunu açmalı → Task 1 testi.
4. **Akıştaki tur soru üretemezse** (`noWords`): kullanıcı boş ekranda kalmamalı, turun açılış ekranına düşmeli → Task 5 tarayıcı kontrolü.
5. **Akışın ortasında geri tuşu**: Bugün ekranına dönülmeli ve halka gerçek durumu göstermeli (odaklanınca yeniden yükleme) → Task 4 ve Task 5 tarayıcı kontrolü.

---

### Task 1: Günün akışı ve ilk kurulum dili (saf mantık + test koşucusu)

**Files:**
- Create: `src/day-flow.ts`
- Create: `tests/day-flow.test.mjs`
- Modify: `package.json` (scripts)

**Interfaces:**
- Consumes: `DailyQuest`, `BonusKind`, `Lang` tipleri (`src/db.ts`, `src/i18n.tsx`) — yalnızca `import type`.
- Produces:
  - `type DayStep = 'review' | 'new' | 'bonus'`
  - `type DayStepState = { step: DayStep; done: boolean }`
  - `dayStepsFor(q: Pick<DailyQuest,'reviewTarget'|'reviewDone'|'newTarget'|'newDone'|'bonusDone'>): DayStepState[]` — hedefi 0 olan tekrar/yeni adımı listede yoktur; `bonus` her zaman vardır.
  - `nextDayStep(q): 'review' | 'bonus' | 'done'` — tekrar ya da yeni bitmemişse `'review'` (ikisi aynı oturumdur), değilse tur bitmemişse `'bonus'`, değilse `'done'`.
  - `dayStepHref(next: 'review'|'bonus'|'done', bonus: BonusKind): string` — `'/review?flow=1'`, bonus için `'/context?quest=1&flow=1'` ya da `'/functions?quest=1&flow=1'`, `'done'` için `'/day-done'`.
  - `resolveLang(stored: string | undefined, freshInstall: boolean, locale: string | undefined): Lang`

- [ ] **Step 1: Testleri yaz** (`tests/day-flow.test.mjs`, `import { ... } from '../src/day-flow.ts'`):
  - `dayStepsFor({reviewTarget:5,reviewDone:5,newTarget:10,newDone:0,bonusDone:false})` → `[{step:'review',done:true},{step:'new',done:false},{step:'bonus',done:false}]`
  - hedefler 0 iken → `[{step:'bonus',done:false}]` (Review Focus 2)
  - `nextDayStep` aynı girdide → `'review'`; tekrar+yeni bitmiş, tur bitmemiş → `'bonus'` (Review Focus 3); hepsi bitmiş → `'done'`; hedefler 0 → `'bonus'`.
  - `dayStepHref('bonus','functions')` → `'/functions?quest=1&flow=1'`; `dayStepHref('done','context')` → `'/day-done'`.
  - `resolveLang(undefined, false, 'en-US')` → `'tr'` (Review Focus 1); `resolveLang(undefined, true, 'en-US')` → `'en'`; `resolveLang(undefined, true, 'tr-TR')` → `'tr'`; `resolveLang('en', false, 'tr-TR')` → `'en'`; `resolveLang(undefined, true, undefined)` → `'tr'`.
- [ ] **Step 2: `package.json`'a `"test": "node --test --experimental-strip-types tests/"` ekle; `npm test` çalıştır** — Beklenen: modül bulunamadığı için FAIL.
- [ ] **Step 3: `src/day-flow.ts`'i yaz** (yalnızca `import type`; Node tip ayıklamasıyla çalışabilmesi için başka modülden değer içe aktarmaz).
- [ ] **Step 4: `npm test`** — Beklenen: tüm testler PASS. `npx tsc --noEmit` temiz.

### Task 2: Görsel dil — Inter, boşluklar, ortak bileşenler

**Files:**
- Modify: `package.json` (bağımlılık), `src/theme.ts:224-245` (`fonts`, `spacing`, `radius`), `src/app/_layout.tsx` (yazı tipi yükleme, ~satır 10-17 ve `useFonts`), `src/components/ui.tsx` (Card, Button, Pill, EmptyState stilleri)

**Interfaces:**
- Produces: `fonts.regular|medium|semibold|bold|italic|boldItalic` Inter ailelerini gösterir; `fonts.display` aynı. Bileşen API'leri değişmez.

- [ ] **Step 1: `npx expo install @expo-google-fonts/inter`**; paketteki gerçek dosya adlarını kontrol et (`ls node_modules/@expo-google-fonts/inter`), italik varyant varsa onu, yoksa `italic: Inter_400Regular` + kullanım yerlerinde `fontStyle:'italic'`.
- [ ] **Step 2: `_layout.tsx`'te IBM Plex Mono alt-yol içe aktarmalarını Inter 400/500/600/700/800 (+italikler) ile değiştir; `theme.ts` `fonts` belirteçlerini güncelle.**
- [ ] **Step 3: Boşluk ve köşe ölçeğini büyüt** (`radius.md`/`lg` ≈ 16/22, ekran kenarı `spacing.lg` → 20 civarı); `Card` ince kenarlık yerine yüzey farkı, `Button` yüksekliği ≥ 52, `Pill` yumuşak.
- [ ] **Step 4: IBM Plex Mono'ya başka referans kalmadığını doğrula** (`grep -rn IBMPlex src`), sonra paketi kaldır (`npm uninstall @expo-google-fonts/ibm-plex-mono`).
- [ ] **Step 5: Doğrula** — web önizlemesi telefon boyutu: Bugün, Oku, Kart, Ayarlar ekranlarında metin Inter, Arapça harfler bitişik (Abay), gece/gündüz. `npx expo lint`, `npx tsc --noEmit` temiz.

### Task 3: İlk açılış — kurulum kalkar, 3 sayfalık resimli tanıtım

**Files:**
- Modify: `src/db.ts:397-426` (`loadSettings`), `src/screens/IntroScreen.tsx` (yeniden yazılır), `src/app/(tabs)/index.tsx`, `src/i18n.tsx` (intro anahtarları)
- Create: `src/components/IntroArt.tsx` (üç resim: `CardsArt`, `VerseArt`, `StreakArt`)
- Delete: `src/screens/OnboardingScreen.tsx` ve kullanılmayan `onboarding_*` anahtarları

**Interfaces:**
- Consumes: `resolveLang` (Task 1).
- Produces: `IntroScreen({ onDone }: { onDone: () => void })` (aynı imza).

- [ ] **Step 1: `loadSettings`** — `rows.length === 0` iken `lang = resolveLang(undefined, true, Intl.DateTimeFormat().resolvedOptions().locale)`; `lang` ve `onboarded=1` hemen `saveSetting` ile yazılır; dönüşte `onboarded: true`, `introSeen: false`. Diğer durumlarda `lang = resolveLang(map.get('lang'), false, undefined)`.
- [ ] **Step 2: `IntroArt.tsx`** — taslaktaki üç resim (`tanitim-kart-pratik.html` üst satır): üst üste iki kart, en üstte `قَالَ` / meal anlamı; yeşil vurgulu âyet + kalın meal (1:4 ya da 2:67 metni sabit yazılır); 🔥 + 7 günlük takvim (5 dolu). Arapça `ArabicText` ile.
- [ ] **Step 3: `IntroScreen`** — 3 sayfa, sağ üstte "Geç", nokta göstergesi, altta tek düğme ("Devam", son sayfada "Başla"); her sayfada başlık + tek cümle (metinler spec §4). Kaydırma ya da düğmeyle ilerleme.
- [ ] **Step 4: `(tabs)/index.tsx`** — `OnboardingScreen` dalını kaldır; `!settings.introSeen` ise `IntroScreen`. `OnboardingScreen.tsx` ve `onboarding_*` anahtarlarını sil; eski `intro_4..12` anahtarlarını kaldır, yeni `intro_1..3_title/body` TR+EN yaz.
- [ ] **Step 5: Doğrula** — önizlemede site verisini temizle (OPFS/IndexedDB) → tanıtım 3 sayfa, "Geç" ve "Başla" Bugün'e götürür, dil tarayıcı diline göre; mevcut veriyle açılışta tanıtım/kurulum çıkmaz, dil değişmez. `npm test`, lint, tsc temiz.

### Task 4: Bugün ekranı — halka, tek düğme, üç çip

**Files:**
- Modify: `src/screens/TodayScreen.tsx` (yeniden yazılır, ~1060 satırdan belirgin biçimde kısa), `src/app/(tabs)/index.tsx` (props), `src/i18n.tsx`
- Create: `src/components/ProgressRing.tsx`

**Interfaces:**
- Consumes: `getDailyQuest`, `getDayProgress`/seri verisi (mevcut `db.ts`), `dayStepsFor`, `nextDayStep`, `dayStepHref` (Task 1).
- Produces: `TodayScreen({ settings, onNavigate, onOpenReading }: { settings: Settings; onNavigate: (href: string) => void; onOpenReading: (surah?: number) => void })`; `ProgressRing({ done, total, size? })`.

- [ ] **Step 1: `ProgressRing`** — SVG yoksa iki yarım daire/`View` döndürme ile; `react-native-svg` projede yoksa ekleme, `View` tabanlı çiz.
- [ ] **Step 2: `TodayScreen`** — taslak A'ya göre: logo + 🔥 seri (`showStreak` kapalıysa gizli), tek satır durum, `ProgressRing`, büyük düğme (`nextDayStep` → `'review'`/`'bonus'` için "Başla"/"Devam et", `'done'` için "Bir tur daha" → Pratik), altında sıradaki adım satırı ("10 yeni kelime · ~5 dk"; süre ≈ kart sayısı × 20 sn, dakikaya yuvarla, en az 1), `dayStepsFor` çipleri, "Okumaya devam" satırı (`settings.lastSurah:lastAyah`). Ekran odaklanınca (`useFocusEffect`) görev yeniden yüklenir.
- [ ] **Step 3: Kaldırılan bölümlerin (döngü açıklaması, kademe yolu, istatistik kutuları, kapsam, edatlar, tanıdık, kısayollar, günün kelimesi) kodunu ve kullanılmayan i18n anahtarlarını sil**; taşınanlar Task 7/8'de yeniden kullanılacak veri işlevleri `db.ts`'te kalır.
- [ ] **Step 4: Doğrula** — önizleme: yeni kullanıcıda "0/3", düğme `/review?flow=1`'e gider; tekrar bitince geri dönüldüğünde halka güncel (Review Focus 5); kelime yokken tek çip ve düğme tura gider. Gece/gündüz, TR/EN, taklit güvenli alan. Lint, tsc temiz.

### Task 5: Günün akışı — adımdan adıma geçiş ve "Gün tamam"

**Files:**
- Create: `src/hooks/use-continue-day.ts`, `src/screens/DayDoneScreen.tsx`, `src/app/day-done.tsx`
- Modify: `src/app/review.tsx` + `src/screens/ReviewScreen.tsx` (oturum sonu), `src/app/context.tsx`, `src/app/functions.tsx`, `src/screens/ContextScreen.tsx`, `src/screens/FunctionWordsScreen.tsx` (açılışı atla, özet), `src/app/_layout.tsx` (`Stack.Screen name="day-done"`), `scripts/prepare-web.mjs` (`'day-done'`)

**Interfaces:**
- Consumes: `nextDayStep`, `dayStepHref` (Task 1); `getDailyQuest`, `markQuestBonus`, `questExtraFor`/`quest.extra`, `quest.extraAvailable`.
- Produces: `useContinueDay(): () => Promise<void>` — görevi yükler, `router.replace(dayStepHref(nextDayStep(q), q.bonus))`. `ContextScreen`/`FunctionWordsScreen` yeni prop: `flow?: boolean` (açılışı atla, özette "Devam"). `DayDoneScreen({ onHome, onExtra })`.

- [ ] **Step 1: `useContinueDay`** (`src/hooks/`), `markQuestBonus` tamamlanmasını bekleyerek çağrılabilir olmalı (özet ekranındaki "Devam" önce `onRoundComplete`'in yazmasını bekler).
- [ ] **Step 2: Tekrar oturumu sonu** — `flow=1` ise "Seans tamamlandı" ekranında tek birincil düğme "Devam" → `useContinueDay`; değilse bugünkü davranış.
- [ ] **Step 3: Turlar** — `flow` iken `phase` başlangıcı `'playing'` (Bağlam: yön `'ar'`); soru üretilemezse `'intro'`'ya düş (Review Focus 4); özet ekranında "Devam" → `useContinueDay`.
- [ ] **Step 4: `DayDoneScreen`** — 🎉, "Gün tamam", seri ve bugün çalışılan kelime sayısı, "Ana ekrana dön"; `quest.extra && quest.extraAvailable && !quest.extraDone` ise ikincil "Bir tur daha?" (Kök ailesi → `/roots?quest=extra`, Quiz → `/quiz?quest=1`).
- [ ] **Step 5: Doğrula** — önizlemede uçtan uca: Başla → tekrar → Devam → tur (açılış yok) → Devam → Gün tamam → Ana ekran (halka dolu). Tur ortasında geri → Bugün doğru durumda. Tekrar ekranını Kartlarım'dan açınca (flow yok) eski davranış. Lint, tsc, `npm test` temiz.

### Task 6: İki düğmeli tekrar kartı

**Files:**
- Modify: `src/screens/ReviewScreen.tsx` (~satır 30-40 renk eşlemesi, ~300-380 kart arkası ve düğmeler), `src/i18n.tsx`

**Interfaces:**
- Consumes: `applyGrade(db, card, rating)`, `markLearned` (mevcut).
- Produces: yok (iç değişiklik).

- [ ] **Step 1: Düğmeler** — yalnızca `Rating.Again` ("✗ Bilemedim") ve `Rating.Good` ("✓ Bildim"); aralık yazıları ve `Hard`/`Easy` kalkar. "Öğrendim" düğmesi, düğmelerin üstünde soluk, altı çizili bağlantı: "Bu kelimeyi zaten biliyorum" / "I already know this word".
- [ ] **Step 2: Kart** — ön yüz: Arapça, okunuş, tek "Anlamı görmek için dokun" (ikinci tekrar eden ipucu satırı kalkar); arka yüz: anlam, örnek âyet + kalın meal, ref. "100 · Müfredat kademesi" türü etiketler kalkar. Üstte ince ilerleme çubuğu + "4/10".
- [ ] **Step 3: Doğrula** — önizlemede bir oturum: Bilemedim'e basılan kart aynı oturumda geri gelir, Bildim ilerletir; "zaten biliyorum" kartı çıkarır. Lint, tsc temiz.

### Task 7: Pratik sekmesi; Quiz yığın ekranına taşınır

**Files:**
- Create: `src/screens/PracticeScreen.tsx`, `src/app/(tabs)/practice.tsx`, `src/app/quiz.tsx` (eski `src/app/(tabs)/quiz.tsx` taşınır, geri düğmeli)
- Modify: `src/app/(tabs)/_layout.tsx` (quiz → practice, ikon `flash`), `src/app/_layout.tsx` (`Stack.Screen name="quiz"`), `src/screens/QuizScreen.tsx` (`onClose` prop, geri düğmesi), `scripts/prepare-web.mjs` (`'practice'`), `src/i18n.tsx` (`tab_practice`, "Âyette bul" adı)

**Interfaces:**
- Produces: `PracticeScreen({ onOpen }: { onOpen: (href: string) => void })`. `QuizScreen` yeni prop `onClose?: () => void`.

- [ ] **Step 1: `PracticeScreen`** — taslağa göre başlık + tek alt satır, 2×2 kutu: Âyette bul (`/context`), Kök ailesi (`/roots`), Edatlar (`/functions`, alt satır `öğrenilen/toplam` — mevcut edat ilerleme sorgusu), Quiz (`/quiz`); geniş şeritler: Türkçeden tanıdıklar (`/familiar`, `countFamiliarCandidates` > 0 ise), Günün kelimesi (Bugün'den taşınan veri; "Kartlarıma ekle").
- [ ] **Step 2: Sekme ve route'lar** — `(tabs)/quiz.tsx` silinir, `app/quiz.tsx` olur; Bugün ve diğer yerlerdeki `'/quiz'` bağlantıları çalışmaya devam eder. Bağlam'ın görünen adı her yerde "Âyette bul" / "Find in the verse"; `/context` adresi aynı.
- [ ] **Step 3: Doğrula** — sekme çubuğunda Bugün · Oku · Pratik · Kartlarım · Ayarlar; her kutu doğru ekranı açar, Quiz'de geri düğmesi Pratik'e döner; web'de `/practice` ve `/quiz` doğrudan açılır (`node scripts/prepare-web.mjs` çıktısında iki rota). Lint, tsc temiz.

### Task 8: Kartlarım — İlerleme şeridi

**Files:**
- Modify: `src/screens/CardsScreen.tsx` (başlık bölümü), `src/i18n.tsx`

**Interfaces:**
- Consumes: Bugün'den kalkan veri işlevleri (`getDailyQuest` içindeki `stageLearned/stageTotal`, öğrenilen sayısı ve metin kapsamı veren mevcut `db.ts` işlevleri).

- [ ] **Step 1: Şerit** — yalnızca sekme hâlinde (`asTab`): "Öğrenilen 12 · İlk 100 ●●●○ 12/65 · Metin %12" tek kart; açıklama yok.
- [ ] **Step 2: Doğrula** — sayılar eski Bugün ekranındakilerle aynı (aynı kullanıcı verisinde karşılaştır). Lint, tsc temiz.

### Task 9: Tur açılışları, Ayarlar ve kalan ekranlarda metin sadeleştirme

**Files:**
- Modify: `src/screens/ContextScreen.tsx`, `src/screens/RootFamilyScreen.tsx`, `src/screens/FunctionWordsScreen.tsx`, `src/screens/QuizScreen.tsx`, `src/screens/SettingsScreen.tsx`, `src/screens/FamiliarScreen.tsx`, `src/screens/WordListScreen.tsx`, `src/screens/ReadingScreen.tsx`, `src/i18n.tsx`

- [ ] **Step 1: Tur açılışları** — başlık + tek cümle + (Âyette bul: iki yön düğmesi) + "Başla"; numaralı adım listeleri ve ikinci paragraflar silinir. Quiz: "Kartlarımdan quiz" birincil, Meydan okuma (İlk 100/500) ikincil ve kompakt.
- [ ] **Step 2: Ayarlar ve diğerleri** — bölüm açıklamaları yalnızca gerekliyse tek satır; WordList üst notu tek satır; Familiar açıklaması tek satır.
- [ ] **Step 3: Doğrula** — her ekranın ilk görünümünde en fazla bir açıklama cümlesi (TR/EN). Lint, tsc temiz.

### Task 10: Temizlik ve bütün doğrulama

**Files:** kullanılmayan bileşen/anahtar/stil temizliği (`src/**`), `src/i18n.tsx`

- [ ] **Step 1: Kullanılmayanları sil** — `t('…')` ile kullanılmayan i18n anahtarları (TR+EN birlikte), kullanılmayan bileşenler ve stiller.
- [ ] **Step 2: Komutlar** — `npm test`, `npm run check:content`, `npx expo lint`, `npx tsc --noEmit` — hepsi temiz.
- [ ] **Step 3: Önizlemede tam tur** — temiz kurulum (tanıtım → Bugün → akış → Gün tamam) ve mevcut veriyle açılış; gece/gündüz, TR/EN, taklit güvenli alan (üst 48 px, alt 24 px), tablet genişliği. Konsolda hata yok.
- [ ] **Step 4: Kullanıcıya rapor** — ekran görüntüleriyle özet; "Yayına al" onayı beklenir.
