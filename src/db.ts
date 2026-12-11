import type { SQLiteDatabase } from 'expo-sqlite';
import { resolveLang } from './day-flow';
import type { Lang } from './i18n';
import { mealWithHighlight, type MealSpan } from './meal-highlight';
import { restorePendingUserData } from './content-update';
import {
  computeStreak,
  createStoredCard,
  daysSinceActive,
  gradeCard,
  isNewCard,
  localDayKey,
  Rating,
  type Grade,
  type StoredCard,
  weekActiveCount,
} from './srs';

// ---------------------------------------------------------------- tipler

export interface Settings {
  lang: Lang;
  dailyNew: number;
  stage: number;
  lastSurah: number;
  lastAyah: number;
  showGlosses: boolean;
  /** İlk açılış tanıtımı tamamlandı mı? */
  onboarded: boolean;
  /** Gün serisi ve haftalık sayaç gösterilsin mi? */
  showStreak: boolean;
  /** Uygulama tanıtımı (öğretici) görüldü mü? */
  introSeen: boolean;
  /** Kur'an yazısı: Türk mushafı (Abay hattı, varsayılan) ya da bilgisayar hattı. */
  arabicScript: ArabicScript;
}

/**
 * - uthmani: "Bilgisayar hattı": Osmanî imlâ (Tanzil), cihazın yazı tipi
 * - abay: Diyanet'in Türk mushafı imlâsı, Abay hattı (Muhammet Abay)
 */
export type ArabicScript = 'uthmani' | 'abay';

export const DEFAULT_SETTINGS: Settings = {
  lang: 'tr',
  dailyNew: 10,
  stage: 100,
  lastSurah: 1,
  lastAyah: 1,
  showGlosses: false,
  // Yalnızca ayarlar okunamazsa kullanılır: tanıtımı zorla açma.
  onboarded: true,
  showStreak: true,
  introSeen: true,
  arabicScript: 'abay',
};

export interface LemmaRow {
  id: string;
  rank: number;
  arabic: string;
  translit: string | null;
  root: string | null;
  category: string;
  pos_tr: string | null;
  pos_en: string | null;
  occurrences: number;
  coverage_pct: number;
  meaning_tr: string | null;
  meaning_en: string | null;
  is_function: number;
  /** Türkçeden tanıdıklık: 'tanidik' | 'yakin' | 'yanlis' | null */
  familiar_kind?: string | null;
  /** İlgili Türkçe kelime (ör. kitap, dua, nar) */
  familiar_tr?: string | null;
}

export interface StudyItem {
  lemma: LemmaRow;
  card: StoredCard;
  isNew: boolean;
}

export interface Stats {
  introduced: number;
  learned: number;
  due: number;
  newAvailable: number;
  reviewedCoverage: number;
  learnedCoverage: number;
  streak: number;
  /** Bu takvim haftasında çalışılan gün sayısı. */
  weekActive: number;
  /** Son çalışılan günden bu yana geçen gün; hiç çalışılmadıysa null. */
  daysSinceActive: number | null;
  todayReviews: number;
  totalReviews: number;
  /** Kademedeki edat/zamir dışı kelime sayısı (ilerleme paydası). */
  stageTotal: number;
  /** Ayrı edat/zamir yönteminde öğrenilen kelime sayısı. */
  functionMastered: number;
  /** Toplam edat/zamir sayısı. */
  functionTotal: number;
  /** Öğrenilen edat/zamirlerin metin kapsamı (kendi havuzuna göre). */
  functionCoverage: number;
}

/** Günün pekiştirme turu türü. */
export type BonusKind = 'context' | 'roots' | 'functions';

/** Üç günde bir gelen ek görev. */
export type QuestExtra = 'roots' | 'quiz';

/** Günün görevi: tekrar + yeni kelime + pekiştirme. */
export interface DailyQuest {
  day: string;
  /** Gün başında sabitlenen hedefler. */
  reviewTarget: number;
  newTarget: number;
  reviewDone: number;
  newDone: number;
  bonusDone: boolean;
  /** O gün önerilen pekiştirme turu. */
  bonus: BonusKind;
  /** Üç günlük döngünün ek görevi: kök ailesi, ertesi gün quiz. */
  extra: QuestExtra | null;
  /** Ek görev için destede yeterli kelime var mı? */
  extraAvailable: boolean;
  extraDone: boolean;
  /** Tekrar ve yeni adımları bitti mi? */
  coreDone: boolean;
  /** "Gün tamam" için gereken kelime sayısı (0: yalnızca pekiştirme). */
  minTarget: number;
  /** Günün asgarisi tamam mı? ("Gün tamam") */
  minDone: boolean;
  /** Çekirdek + pekiştirme bitti mi? ("Tam görev") */
  completed: boolean;
  /** Birikmiş tekrar yüzünden bugün yeni kelime durduruldu mu? */
  newPaused: boolean;
  /** Günlük tavanı aştığı için sonraki günlere kalan tekrar sayısı. */
  reviewDeferred: number;
  stage: number;
  stageLearned: number;
  stageTotal: number;
}

export interface SurahRow {
  number: number;
  name_arabic: string;
  name_latin: string;
  name_tr: string;
  name_en: string;
  verses_count: number;
  revelation_place: string;
  revelation_order: number;
}

export interface VerseRow {
  key: string;
  surah: number;
  ayah: number;
  text_uthmani: string;
  meal_tr: string | null;
  meal_en: string | null;
}

export interface WordRow {
  id: number;
  verse_key: string;
  surah: number;
  ayah: number;
  position: number;
  surface: string;
  /** Diyanet âyet metnindeki kelime sırası; iki satır aynı parçayı paylaşabilir. */
  dy_start: number | null;
  gloss_tr: string | null;
  gloss_en: string | null;
  translit: string | null;
  lemma_id: string | null;
  meaning_tr: string | null;
  meaning_en: string | null;
  root: string | null;
  occurrences: number | null;
  lemma_translit: string | null;
  is_function: number | null;
}

export interface ExampleVerse {
  verse_key: string;
  position: number;
  surface: string;
  text_uthmani: string;
  meal_tr: string | null;
  meal_en: string | null;
  hl_tr: string | null;
  hl_en: string | null;
  dy_start: number | null;
}

export interface QuizQuestion {
  lemma: LemmaRow;
  options: string[];
  answer: string;
}

export interface ContextQuestion {
  lemma: LemmaRow;
  verseKey: string;
  surah: number;
  ayah: number;
  text: string;
  mealTr: string | null;
  mealEn: string | null;
  /** Gösterilecek meal (arayüz diline göre) ve içinde kalın yazılacak karşılık */
  meal: string | null;
  mealHighlight: MealSpan | null;
  /**
   * Mealde kalın karşılık yoksa (yalnızca hiçbir âyette karşılığı bulunamayan
   * nadir kelimeler) boşluğun altında gösterilen kelime-kelime anlam.
   */
  hint: string | null;
  position: number;
  answer: string;
  options: string[];
}

export interface ReverseContextQuestion {
  lemma: LemmaRow;
  verseKey: string;
  surah: number;
  ayah: number;
  text: string;
  position: number;
  surface: string;
  meal: string;
  mealBefore: string;
  mealAfter: string;
  answer: string;
  options: string[];
}

// ---------------------------------------------------------------- kurulum

export async function initUserSchema(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS user_cards (
      lemma_id TEXT PRIMARY KEY,
      due TEXT NOT NULL,
      stability REAL NOT NULL DEFAULT 0,
      difficulty REAL NOT NULL DEFAULT 0,
      scheduled_days REAL NOT NULL DEFAULT 0,
      reps INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      learning_steps INTEGER NOT NULL DEFAULT 0,
      state INTEGER NOT NULL DEFAULT 0,
      last_review TEXT,
      created_at TEXT NOT NULL,
      created_day TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_cards_due ON user_cards(due);
    CREATE INDEX IF NOT EXISTS idx_user_cards_day ON user_cards(created_day);
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lemma_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      reviewed_at TEXT NOT NULL,
      day TEXT NOT NULL,
      due TEXT NOT NULL,
      state INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reviews_day ON reviews(day);
    CREATE INDEX IF NOT EXISTS idx_reviews_lemma_day ON reviews(lemma_id, day);
    CREATE TABLE IF NOT EXISTS user_learned (
      lemma_id TEXT PRIMARY KEY,
      learned_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_learned_at ON user_learned(learned_at);
    CREATE TABLE IF NOT EXISTS user_missed (
      lemma_id TEXT PRIMARY KEY,
      missed_at TEXT NOT NULL,
      miss_count INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_user_missed_at ON user_missed(missed_at);
    CREATE TABLE IF NOT EXISTS user_function (
      lemma_id TEXT PRIMARY KEY,
      correct INTEGER NOT NULL DEFAULT 0,
      seen INTEGER NOT NULL DEFAULT 0,
      mastered INTEGER NOT NULL DEFAULT 0,
      last_seen TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_user_function_mastered ON user_function(mastered);
    CREATE TABLE IF NOT EXISTS user_quests (
      day TEXT PRIMARY KEY,
      review_target INTEGER NOT NULL DEFAULT 0,
      new_target INTEGER NOT NULL DEFAULT 0,
      bonus_done INTEGER NOT NULL DEFAULT 0,
      extra_done INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  try {
    // Eski kurulumlarda ek görev sütunu yok
    await db.execAsync('ALTER TABLE user_quests ADD COLUMN extra_done INTEGER NOT NULL DEFAULT 0');
  } catch {
    // sütun zaten var
  }
  await assertContentReady(db);
  await restorePendingUserData(db);
  await migrateFunctionWords(db);
  await migrateFamiliarKnown(db);
}

/**
 * İlk sürümde tanıdık kelimede "Biliyorum", kartı tek bir "Kolay" puanla
 * uzun aralığa gönderiyordu. Artık bu kelimeler "Öğrendim" listesine gider.
 * Bir kez çalışır; sonradan normal oturumda "Kolay" denen kelimelere dokunmaz.
 */
async function migrateFamiliarKnown(db: SQLiteDatabase): Promise<void> {
  try {
    const done = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'migration_familiar_known'",
    );
    if (done) return;
    await db.execAsync(`
      INSERT OR IGNORE INTO user_learned(lemma_id, learned_at)
        SELECT c.lemma_id, COALESCE(c.last_review, c.created_at)
          FROM user_cards c
          JOIN lemmas l ON l.id = c.lemma_id
         WHERE l.familiar_kind = 'tanidik'
           AND (SELECT COUNT(*) FROM reviews r WHERE r.lemma_id = c.lemma_id) = 1
           AND EXISTS (SELECT 1 FROM reviews r WHERE r.lemma_id = c.lemma_id AND r.rating = 4);
      DELETE FROM user_cards WHERE lemma_id IN (SELECT lemma_id FROM user_learned);
      INSERT OR REPLACE INTO settings(key, value) VALUES('migration_familiar_known', '1');
    `);
  } catch {
    // familiar_kind sütunu olmayan eski içerikte sessizce geç
  }
}

/**
 * İçerik veritabanının gerçekten yüklendiğini doğrular. Boş veya yarım kalmış
 * bir kopya açıldığında anlaşılmaz SQL hataları yerine açık bir mesaj verir.
 */
async function assertContentReady(db: SQLiteDatabase): Promise<void> {
  try {
    const meta = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'content_version'",
    );
    const lemmas = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lemmas');
    if (!meta?.value || (lemmas?.n ?? 0) < 1) {
      throw new Error('İçerik veritabanı eksik veya bozuk.');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('İçerik veritabanı')) {
      throw error;
    }
    throw new Error('İçerik veritabanı yüklenemedi. Sayfayı yenileyip tekrar deneyin.');
  }
}

/**
 * Eski sürümde edat/zamirler normal kart akışındaydı. Yeni içerik
 * veritabanında bunlar `is_function = 1` olarak işaretli; kartlarını ve
 * "bilemediklerim" kayıtlarını temizleyip, "öğrendim" işaretlerini ayrı
 * edat/zamir ilerlemesine taşır.
 */
async function migrateFunctionWords(db: SQLiteDatabase): Promise<void> {
  try {
    await db.execAsync(`
      INSERT OR IGNORE INTO user_function(lemma_id, correct, seen, mastered, last_seen)
        SELECT ul.lemma_id, 2, 2, 1, ul.learned_at
          FROM user_learned ul
          JOIN lemmas l ON l.id = ul.lemma_id
         WHERE l.is_function = 1;
      DELETE FROM user_cards
       WHERE lemma_id IN (SELECT id FROM lemmas WHERE is_function = 1);
      DELETE FROM user_missed
       WHERE lemma_id IN (SELECT id FROM lemmas WHERE is_function = 1);
      DELETE FROM user_learned
       WHERE lemma_id IN (SELECT id FROM lemmas WHERE is_function = 1);
    `);
  } catch {
    // eski içerik veritabanında is_function yoksa sessizce devam et
  }
}

// ---------------------------------------------------------------- ayarlar

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value === '1' || value === 'true';
}

function deviceLocale(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return undefined;
  }
}

export async function loadSettings(db: SQLiteDatabase): Promise<Settings> {
  // migration_* satırları iç bayraklardır; kullanıcı ayarı sayılmaz.
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM settings WHERE key NOT LIKE 'migration\\_%' ESCAPE '\\'",
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  // Hiç ayar satırı yoksa temiz kurulumdur: kurulum soruları sorulmaz, dil
  // cihaz dilinden seçilip hemen kaydedilir (sonraki açılışlarda değişmesin).
  const freshInstall = rows.length === 0;
  const lang = resolveLang(map.get('lang'), freshInstall, deviceLocale());
  if (freshInstall) {
    await saveSetting(db, 'lang', lang);
    await saveSetting(db, 'onboarded', true);
  }
  const num = (key: keyof Settings, fallback: number) => {
    const raw = map.get(key);
    const n = raw === undefined ? NaN : Number(raw);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    lang,
    // Eski sürümde 40'a kadar seçilebiliyordu ama günde en fazla 30 açılıyordu.
    dailyNew: Math.max(1, Math.min(DAILY_NEW_MAX, num('dailyNew', DEFAULT_SETTINGS.dailyNew))),
    stage: num('stage', DEFAULT_SETTINGS.stage),
    lastSurah: num('lastSurah', DEFAULT_SETTINGS.lastSurah),
    lastAyah: num('lastAyah', DEFAULT_SETTINGS.lastAyah),
    showGlosses: parseBool(map.get('showGlosses'), DEFAULT_SETTINGS.showGlosses),
    // Kurulum soruları kalktı; tanıtım `introSeen` ile yönetilir.
    onboarded: true,
    showStreak: parseBool(map.get('showStreak'), DEFAULT_SETTINGS.showStreak),
    // Yeni ve mevcut kullanıcılar tanıtımı bir kez görür.
    introSeen: parseBool(map.get('introSeen'), false),
    // Seçim yapılmamışsa Abay (Türk mushafı) kullanılır.
    arabicScript: map.get('arabicScript') === 'uthmani' ? 'uthmani' : 'abay',
  };
}

// ---------------------------------------------------------------- Kur'an yazısı

let activeScript: ArabicScript = 'uthmani';

/** Etkin Kur'an yazısı (boşluk doldurma konumları buna göre seçilir). */
export function getArabicScript(): ArabicScript {
  return activeScript;
}

/** Diyanet karşılığı olan içerik sütunları: tablo → (sütun → Diyanet sütunu). */
const DIYANET_COLUMNS: Record<string, Record<string, string>> = {
  lemmas: { arabic: 'arabic_dy' },
  words: { surface: 'surface_dy' },
  verses: { text_uthmani: 'text_diyanet' },
};

/**
 * Kur'an yazısını değiştirir. Abay seçiliyse içerik tablolarıyla aynı adlı
 * geçici görünümler (TEMP VIEW) oluşturulur; SQLite önce geçici şemaya baktığı
 * için bütün sorgular Arapça sütunları Diyanet imlâsıyla okur, sorguların
 * değişmesi gerekmez. İçerik tablolarına hiç yazılmadığından bu güvenlidir.
 */
export async function applyArabicScript(db: SQLiteDatabase, script: ArabicScript): Promise<void> {
  const statements: string[] = [];
  for (const table of Object.keys(DIYANET_COLUMNS)) {
    statements.push(`DROP VIEW IF EXISTS temp.${table};`);
  }
  if (script === 'abay') {
    for (const [table, mapping] of Object.entries(DIYANET_COLUMNS)) {
      const columns = await db.getAllAsync<{ name: string }>(`PRAGMA main.table_info(${table})`);
      const names = new Set(columns.map((c) => c.name));
      // İçerik eski sürümse (Diyanet sütunları yoksa) Arap imlâsında kal.
      if (!Object.values(mapping).every((column) => names.has(column))) {
        activeScript = 'uthmani';
        await db.execAsync(statements.join('\n'));
        return;
      }
      const select = columns
        .map(({ name }) =>
          mapping[name] ? `COALESCE(${mapping[name]}, ${name}) AS ${name}` : name,
        )
        .join(', ');
      statements.push(`CREATE TEMP VIEW ${table} AS SELECT ${select} FROM main.${table};`);
    }
  }
  await db.execAsync(statements.join('\n'));
  activeScript = script;
}

export async function saveSetting(db: SQLiteDatabase, key: string, value: string | number | boolean): Promise<void> {
  const raw = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  await db.runAsync('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, raw);
}

// ---------------------------------------------------------------- kartlar

const CARD_COLUMNS =
  'lemma_id, due, stability, difficulty, scheduled_days, reps, lapses, learning_steps, state, last_review, created_at, created_day';

async function insertCard(db: SQLiteDatabase, card: StoredCard): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO user_cards(${CARD_COLUMNS}) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    card.lemma_id,
    card.due,
    card.stability,
    card.difficulty,
    card.scheduled_days,
    card.reps,
    card.lapses,
    card.learning_steps,
    card.state,
    card.last_review,
    card.created_at,
    card.created_day,
  );
}

type SessionRow = LemmaRow & StoredCard;

function toStudyItem(row: SessionRow): StudyItem {
  const { lemma_id, due, stability, difficulty, scheduled_days, reps, lapses, learning_steps, state, last_review, created_at, created_day, ...lemma } = row;
  const card: StoredCard = {
    lemma_id,
    due,
    stability,
    difficulty,
    scheduled_days,
    reps,
    lapses,
    learning_steps,
    state,
    last_review,
    created_at,
    created_day,
  };
  return { lemma, card, isNew: isNewCard(card) };
}

/** Yerel günün başlangıcı ve bitişi (ISO, UTC) ile gün anahtarı. */
function dayBounds(now: Date): { day: string; startIso: string; endIso: string } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { day: localDayKey(now), startIso: start.toISOString(), endIso: end.toISOString() };
}

/** Görev turları için "deste": Kartlarım + yeni kelime olarak bekleyenler. */
const DECK_IDS_SQL = `SELECT c.lemma_id FROM user_cards c JOIN lemmas l ON l.id = c.lemma_id
   WHERE l.is_function = 0
     AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = c.lemma_id)`;

/** Kart desteden çıkarılmamış ve edat/zamir değil. (c ve l takma adları) */
const ACTIVE_CARD_SQL =
  'l.is_function = 0 AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = c.lemma_id)';

/**
 * Bugün tekrar sırası gelen, daha önce çalışılmış ve bugün henüz
 * tekrarlanmamış kart. Parametreler: gün sonu ISO, gün başı ISO.
 * Gün içinde saati gelen kartlar da sabah listeye girer; böylece görev
 * hedefi gün içinde kendiliğinden büyümez.
 */
const DUE_TODAY_SQL = 'c.state <> 0 AND c.due < ? AND (c.last_review IS NULL OR c.last_review < ?)';

/**
 * Türkçe arayüzde Türkçeden zaten tanıdık kelimeler (kitap, cennet, kalp…)
 * yeni kelime sırasına ve "Yeni kelime" sayacına girmez; bunlar ayrı bir
 * "Tanıdık kelimeler" turunda hızlıca işaretlenir. (l takma adı)
 */
function familiarSkipSql(lang: Lang): string {
  return lang === 'tr' ? " AND (l.familiar_kind IS NULL OR l.familiar_kind <> 'tanidik')" : '';
}

/** Bir oturumda en fazla kaç vadesi gelmiş kart tekrar edilir. */
export const REVIEW_LIMIT = 60;
/** Bir günde en fazla kaç yeni kart açılır (ayar ne olursa olsun üst sınır). */
export const NEW_LIMIT = 30;
/** Ayarlardaki günlük yeni kelime aralığı; üst sınır günlük tavanla aynı. */
export const DAILY_NEW_MIN = 5;
export const DAILY_NEW_MAX = NEW_LIMIT;
/** "Gün tamam" için çalışılması gereken kelime sayısı (az ama devamlı). */
export const MIN_DAILY = 10;

/** Günün görev ilerlemesi için ham sayılar. */
interface DayProgress {
  /** Bugün tekrar edilen (ilk kez bugünden önce çalışılmış) farklı kelime. */
  reviewDone: number;
  /** Bugün tekrar sırası gelen ve henüz tekrarlanmamış kart. */
  reviewRemaining: number;
  /** Bugün ilk kez çalışılan farklı kelime. */
  newDone: number;
  /** Bugün daha açılabilecek yeni kelime (kota ve havuz sınırlı). */
  newAvailable: number;
  /** Bugün çalışılıp kısa aralıkla yeniden vadesi gelmiş kartlar (görev dışı). */
  learningDue: number;
  /** Günlük tavanı aştığı için sonraki günlere kalan tekrar sayısı. */
  reviewDeferred: number;
  /** Tekrar borcu varken yeni kelime açılmaz. */
  newPaused: boolean;
}

async function getDayProgress(
  db: SQLiteDatabase,
  settings: Pick<Settings, 'dailyNew' | 'stage' | 'lang'>,
  now: Date,
): Promise<DayProgress> {
  const { day, startIso, endIso } = dayBounds(now);
  const skip = familiarSkipSql(settings.lang);
  const row = await db.getFirstAsync<{
    reviewDone: number;
    newDone: number;
    reviewRemaining: number;
    learningDue: number;
    pendingNew: number;
    freshNew: number;
  }>(
    `SELECT
       (SELECT COUNT(DISTINCT r.lemma_id) FROM reviews r JOIN lemmas l ON l.id = r.lemma_id
         WHERE r.day = ? AND l.is_function = 0
           AND EXISTS (SELECT 1 FROM reviews p WHERE p.lemma_id = r.lemma_id AND p.day < ?)) AS reviewDone,
       (SELECT COUNT(DISTINCT r.lemma_id) FROM reviews r JOIN lemmas l ON l.id = r.lemma_id
         WHERE r.day = ? AND l.is_function = 0${skip}
           AND NOT EXISTS (SELECT 1 FROM reviews p WHERE p.lemma_id = r.lemma_id AND p.day < ?)) AS newDone,
       (SELECT COUNT(*) FROM user_cards c JOIN lemmas l ON l.id = c.lemma_id
         WHERE ${ACTIVE_CARD_SQL} AND ${DUE_TODAY_SQL}) AS reviewRemaining,
       (SELECT COUNT(*) FROM user_cards c JOIN lemmas l ON l.id = c.lemma_id
         WHERE ${ACTIVE_CARD_SQL} AND c.state <> 0 AND c.due <= ? AND c.last_review >= ?) AS learningDue,
       (SELECT COUNT(*) FROM user_cards c JOIN lemmas l ON l.id = c.lemma_id
         WHERE ${ACTIVE_CARD_SQL} AND c.state = 0) AS pendingNew,
       (SELECT COUNT(*) FROM lemmas l LEFT JOIN user_cards c ON c.lemma_id = l.id
         WHERE l.rank <= ? AND l.is_function = 0 AND c.lemma_id IS NULL${skip}
           AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)) AS freshNew`,
    day,
    day,
    day,
    day,
    endIso,
    startIso,
    now.toISOString(),
    startIso,
    settings.stage,
  );
  const newDone = row?.newDone ?? 0;
  const reviewDone = row?.reviewDone ?? 0;
  const reviewRemaining = row?.reviewRemaining ?? 0;
  // Geri dönüş modu: bugünkü tekrarlar günlük tavana sığmıyorsa fazlası
  // sonraki günlere kalır ve borç büyümesin diye yeni kelime açılmaz.
  const reviewSlots = Math.max(0, REVIEW_LIMIT - reviewDone);
  const reviewDeferred = Math.max(0, reviewRemaining - reviewSlots);
  const newPaused = reviewDeferred > 0;
  const newCap = Math.max(0, Math.min(settings.dailyNew, NEW_LIMIT));
  const newAllowance = newPaused ? 0 : Math.max(0, newCap - newDone);
  return {
    reviewDone,
    reviewRemaining,
    newDone,
    newAvailable: Math.min(newAllowance, (row?.pendingNew ?? 0) + (row?.freshNew ?? 0)),
    learningDue: row?.learningDue ?? 0,
    reviewDeferred,
    newPaused,
  };
}

/** LEMMA_COLUMNS'un "l." önekli hâli. */
const LEMMA_COLUMNS_L = `l.id, l.rank, l.arabic, l.translit, l.root, l.category, l.pos_tr, l.pos_en,
              l.occurrences, l.coverage_pct, l.meaning_tr, l.meaning_en, l.is_function,
              l.familiar_kind, l.familiar_tr`;

const SESSION_COLUMNS = `l.id, l.rank, l.arabic, l.translit, l.root, l.category, l.pos_tr, l.pos_en,
            l.occurrences, l.coverage_pct, l.meaning_tr, l.meaning_en, l.is_function,
            l.familiar_kind, l.familiar_tr,
            c.lemma_id, c.due, c.stability, c.difficulty, c.scheduled_days,
            c.reps, c.lapses, c.learning_steps, c.state, c.last_review, c.created_at, c.created_day`;

/**
 * Yeni kelime kartları çeker: önce destede bekleyen hiç çalışılmamış kartlar
 * (okuma ekranından ya da kelime listesinden eklenenler, yarım kalan
 * oturumlar), sonra kademeden sıradaki kelimeler. Türkçeden tanıdık kelimeler
 * yalnızca kademeden çekilirken atlanır; kullanıcı kendisi eklediyse çalışılır. Bekleyen kartlar yeniden kullanıldığı için oturum her
 * açıldığında desteye yeni kart eklenmez.
 */
export async function drawNewItems(
  db: SQLiteDatabase,
  settings: Pick<Settings, 'stage' | 'lang'>,
  count: number,
  now: Date = new Date(),
  excludeIds: string[] = [],
): Promise<StudyItem[]> {
  if (count <= 0) return [];
  const skip = familiarSkipSql(settings.lang);
  const exclude = excludeIds.length
    ? `AND c.lemma_id NOT IN (${excludeIds.map(() => '?').join(',')})`
    : '';
  const pending = await db.getAllAsync<SessionRow>(
    `SELECT ${SESSION_COLUMNS}
       FROM user_cards c
       JOIN lemmas l ON l.id = c.lemma_id
      WHERE c.state = 0 AND ${ACTIVE_CARD_SQL} ${exclude}
      ORDER BY c.created_at ASC, l.rank ASC
      LIMIT ?`,
    ...excludeIds,
    count,
  );
  const items: StudyItem[] = pending.map(toStudyItem);

  const missing = count - items.length;
  if (missing > 0) {
    const fresh = await db.getAllAsync<LemmaRow>(
      `SELECT ${LEMMA_COLUMNS_L}
         FROM lemmas l
         LEFT JOIN user_cards c ON c.lemma_id = l.id
        WHERE c.lemma_id IS NULL AND l.rank <= ?
          AND l.is_function = 0${skip}
          AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)
        ORDER BY l.rank ASC
        LIMIT ?`,
      settings.stage,
      missing,
    );
    for (const lemma of fresh) {
      const card = createStoredCard(lemma.id, now);
      await insertCard(db, card);
      items.push({ lemma, card, isNew: true });
    }
  }
  return items;
}

/**
 * Günlük oturumu kurar: önce bugün sırası gelen tekrarlar (aralığına göre en
 * çok geciken önce; tavanı aşanlar sonraki günlere kalır), sonra bugün
 * kısa aralıkla geri gelen kartlar, en son günlük kotaya göre yeni kelimeler.
 * Görev sayaçlarıyla (getDailyQuest) aynı tanımları kullanır.
 */
export async function buildSession(
  db: SQLiteDatabase,
  settings: Settings,
  now: Date = new Date(),
): Promise<StudyItem[]> {
  const { startIso, endIso } = dayBounds(now);
  const progress = await getDayProgress(db, settings, now);
  const reviewSlots = Math.max(0, REVIEW_LIMIT - progress.reviewDone);

  const reviewRows =
    reviewSlots > 0
      ? await db.getAllAsync<SessionRow>(
          `SELECT ${SESSION_COLUMNS}
             FROM user_cards c
             JOIN lemmas l ON l.id = c.lemma_id
            WHERE ${ACTIVE_CARD_SQL} AND ${DUE_TODAY_SQL}
            ORDER BY (julianday(?) - julianday(c.due)) / MAX(c.scheduled_days, 1) DESC, c.due ASC
            LIMIT ?`,
          endIso,
          startIso,
          now.toISOString(),
          reviewSlots,
        )
      : [];
  const learningRows = await db.getAllAsync<SessionRow>(
    `SELECT ${SESSION_COLUMNS}
       FROM user_cards c
       JOIN lemmas l ON l.id = c.lemma_id
      WHERE ${ACTIVE_CARD_SQL} AND c.state <> 0 AND c.due <= ? AND c.last_review >= ?
      ORDER BY c.due ASC
      LIMIT ?`,
    now.toISOString(),
    startIso,
    REVIEW_LIMIT,
  );

  const items: StudyItem[] = [...reviewRows, ...learningRows].map(toStudyItem);
  const newItems = await drawNewItems(db, settings, progress.newAvailable, now);
  return [...items, ...newItems];
}

export async function applyGrade(db: SQLiteDatabase, card: StoredCard, rating: Grade, now: Date = new Date()): Promise<StoredCard> {
  const result = gradeCard(card, rating, now);
  const updated = result.card;
  await db.runAsync(
    `UPDATE user_cards
        SET due = ?, stability = ?, difficulty = ?, scheduled_days = ?,
            reps = ?, lapses = ?, learning_steps = ?, state = ?, last_review = ?
      WHERE lemma_id = ?`,
    updated.due,
    updated.stability,
    updated.difficulty,
    updated.scheduled_days,
    updated.reps,
    updated.lapses,
    updated.learning_steps,
    updated.state,
    updated.last_review,
    updated.lemma_id,
  );
  await db.runAsync(
    'INSERT INTO reviews(lemma_id, rating, reviewed_at, day, due, state) VALUES(?,?,?,?,?,?)',
    updated.lemma_id,
    rating,
    now.toISOString(),
    localDayKey(now),
    updated.due,
    updated.state,
  );
  return updated;
}

/** Okuma modunda bir kelimeyi kendi kartlarına ekler. Zaten varsa false döner. */
export async function addCardIfMissing(db: SQLiteDatabase, lemmaId: string, now: Date = new Date()): Promise<boolean> {
  const existing = await db.getFirstAsync<{ lemma_id: string }>('SELECT lemma_id FROM user_cards WHERE lemma_id = ?', lemmaId);
  if (existing) return false;
  await insertCard(db, createStoredCard(lemmaId, now));
  return true;
}

export async function hasCard(db: SQLiteDatabase, lemmaId: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ lemma_id: string }>('SELECT lemma_id FROM user_cards WHERE lemma_id = ?', lemmaId);
  return row != null;
}

export async function resetProgress(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(
    'DELETE FROM reviews; DELETE FROM user_cards; DELETE FROM user_learned; DELETE FROM user_missed; DELETE FROM user_function;',
  );
}

export async function getKnownLemmaIds(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ lemma_id: string }>('SELECT lemma_id FROM user_cards');
  return new Set(rows.map((r) => r.lemma_id));
}

export interface StageWord {
  id: string;
  rank: number;
  arabic: string;
  translit: string | null;
  root: string | null;
  category: string;
  meaning_tr: string | null;
  meaning_en: string | null;
  occurrences: number;
  is_function: number;
  in_cards: number;
  learned: number;
}

/**
 * Seçili kademedeki tüm kelimeler (sıklık sırasıyla) ve kullanıcının
 * destesindeki durumları: kartlarında mı, öğrenildi mi.
 */
export async function getStageWords(db: SQLiteDatabase, stage: number): Promise<StageWord[]> {
  return db.getAllAsync<StageWord>(
    `SELECT l.id, l.rank, l.arabic, l.translit, l.root, l.category, l.meaning_tr, l.meaning_en,
            l.occurrences, l.is_function,
            EXISTS (SELECT 1 FROM user_cards c WHERE c.lemma_id = l.id) AS in_cards,
            EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id) AS learned
       FROM lemmas l
      WHERE l.rank <= ?
      ORDER BY l.rank ASC`,
    stage,
  );
}

export interface CardRow {
  lemma_id: string;
  due: string;
  state: number;
  reps: number;
  created_day: string;
  arabic: string;
  translit: string | null;
  root: string | null;
  category: string;
  occurrences: number;
  coverage_pct: number;
  meaning_tr: string | null;
  meaning_en: string | null;
}

/** Kullanıcının kart destesini (en son eklenen önce) getirir. */
export async function getCards(db: SQLiteDatabase): Promise<CardRow[]> {
  return db.getAllAsync<CardRow>(
    `SELECT c.lemma_id, c.due, c.state, c.reps, c.created_day,
            l.arabic, l.translit, l.root, l.category, l.occurrences, l.coverage_pct,
            l.meaning_tr, l.meaning_en
       FROM user_cards c
       JOIN lemmas l ON l.id = c.lemma_id
      WHERE l.is_function = 0
        AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = c.lemma_id)
      ORDER BY c.created_day DESC, l.rank ASC`,
  );
}

/** Kartı desteden çıkarır; tekrar geçmişi istatistiklerde kalır. */
export async function removeCard(db: SQLiteDatabase, lemmaId: string): Promise<void> {
  await db.runAsync('DELETE FROM user_cards WHERE lemma_id = ?', lemmaId);
}

// ------------------------------------------------------- öğrenilen kelimeler

export interface LearnedRow {
  lemma_id: string;
  learned_at: string;
  arabic: string;
  translit: string | null;
  root: string | null;
  category: string;
  occurrences: number;
  coverage_pct: number;
  meaning_tr: string | null;
  meaning_en: string | null;
}

/**
 * Kelimeyi "öğrendim" listesine taşır. Varsa kartı SRS kuyruğundan çıkarır;
 * böylece quiz ve günlük tekrarda bir daha sorulmaz.
 */
export async function markLearned(db: SQLiteDatabase, lemmaId: string, now: Date = new Date()): Promise<void> {
  await db.runAsync(
    'INSERT OR IGNORE INTO user_learned(lemma_id, learned_at) VALUES(?, ?)',
    lemmaId,
    now.toISOString(),
  );
  await db.runAsync('DELETE FROM user_cards WHERE lemma_id = ?', lemmaId);
  await db.runAsync('DELETE FROM user_missed WHERE lemma_id = ?', lemmaId);
}

/** Kelimeyi öğrenilenler listesinden çıkarır; kademe havuzuna geri döner. */
export async function unmarkLearned(db: SQLiteDatabase, lemmaId: string): Promise<void> {
  await db.runAsync('DELETE FROM user_learned WHERE lemma_id = ?', lemmaId);
}

export async function isLearned(db: SQLiteDatabase, lemmaId: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ lemma_id: string }>('SELECT lemma_id FROM user_learned WHERE lemma_id = ?', lemmaId);
  return row != null;
}

/** Öğrenilen kelimeleri (en son işaretlenen önce) getirir. */
export async function getLearned(db: SQLiteDatabase): Promise<LearnedRow[]> {
  return db.getAllAsync<LearnedRow>(
    `SELECT ul.lemma_id, ul.learned_at,
            l.arabic, l.translit, l.root, l.category, l.occurrences, l.coverage_pct,
            l.meaning_tr, l.meaning_en
       FROM user_learned ul
       JOIN lemmas l ON l.id = ul.lemma_id
      ORDER BY ul.learned_at DESC, l.rank ASC`,
  );
}

export async function getLearnedIds(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ lemma_id: string }>('SELECT lemma_id FROM user_learned');
  return new Set(rows.map((r) => r.lemma_id));
}

// ------------------------------------------------------- bilemediklerim

export interface MissedRow {
  lemma_id: string;
  missed_at: string;
  miss_count: number;
  arabic: string;
  translit: string | null;
  root: string | null;
  category: string;
  occurrences: number;
  coverage_pct: number;
  meaning_tr: string | null;
  meaning_en: string | null;
}

/**
 * Quiz'de ikinci turda da bilemeyen kelimeleri listeye ekler.
 * Kelime daha önce listedeyse tarih güncellenir ve sayacı artar.
 */
export async function addMissed(
  db: SQLiteDatabase,
  lemmaIds: string[],
  now: Date = new Date(),
): Promise<void> {
  const stamp = now.toISOString();
  for (const lemmaId of lemmaIds) {
    await db.runAsync(
      `INSERT INTO user_missed(lemma_id, missed_at, miss_count) VALUES(?, ?, 1)
       ON CONFLICT(lemma_id) DO UPDATE SET missed_at = excluded.missed_at,
                                          miss_count = user_missed.miss_count + 1`,
      lemmaId,
      stamp,
    );
  }
}

/** Bilemediklerim listesini (en son bileme önce) getirir. */
export async function getMissed(db: SQLiteDatabase): Promise<MissedRow[]> {
  return db.getAllAsync<MissedRow>(
    `SELECT um.lemma_id, um.missed_at, um.miss_count,
            l.arabic, l.translit, l.root, l.category, l.occurrences, l.coverage_pct,
            l.meaning_tr, l.meaning_en
       FROM user_missed um
       JOIN lemmas l ON l.id = um.lemma_id
      ORDER BY um.missed_at DESC, l.rank ASC`,
  );
}

export async function removeMissed(db: SQLiteDatabase, lemmaId: string): Promise<void> {
  await db.runAsync('DELETE FROM user_missed WHERE lemma_id = ?', lemmaId);
}

/** Bir kademede kaç kelime öğrenildiğini döndürür (meydan okuma yüzdeleri). */
export async function getTierProgress(
  db: SQLiteDatabase,
  tier: number,
): Promise<{ tier: number; learned: number; total: number }> {
  const row = await db.getFirstAsync<{ learned: number; total: number }>(
    `SELECT (SELECT COUNT(*) FROM lemmas WHERE rank <= ? AND is_function = 0) AS total,
            (SELECT COUNT(*) FROM user_learned ul JOIN lemmas l ON l.id = ul.lemma_id
              WHERE l.rank <= ? AND l.is_function = 0) AS learned`,
    tier,
    tier,
  );
  return { tier, learned: row?.learned ?? 0, total: row?.total ?? 0 };
}

// ---------------------------------------------------------------- istatistik

export async function getStats(
  db: SQLiteDatabase,
  dailyNew: number,
  stage: number,
  now: Date = new Date(),
  lang: Lang = 'tr',
): Promise<Stats> {
  const today = localDayKey(now);
  const counts = await db.getFirstAsync<{ introduced: number; learned: number }>(
    `SELECT COUNT(*) AS introduced,
            (SELECT COUNT(*) FROM user_learned ul
               JOIN lemmas l ON l.id = ul.lemma_id
              WHERE l.is_function = 0) AS learned
       FROM user_cards c
       JOIN lemmas l ON l.id = c.lemma_id
      WHERE l.is_function = 0
        AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = c.lemma_id)`,
  );
  const progress = await getDayProgress(db, { dailyNew, stage, lang }, now);
  const coverage = await db.getFirstAsync<{
    reviewed: number;
    learned: number;
    contentTotal: number;
    functionLearned: number;
    functionTotal: number;
  }>(
    `SELECT
       COALESCE((SELECT SUM(l.coverage_pct)
                   FROM lemmas l JOIN user_cards c ON c.lemma_id = l.id
                  WHERE l.is_function = 0 AND c.reps > 0), 0) AS reviewed,
       COALESCE((SELECT SUM(l.coverage_pct)
                   FROM lemmas l JOIN user_learned ul ON ul.lemma_id = l.id
                  WHERE l.is_function = 0), 0) AS learned,
       COALESCE((SELECT SUM(coverage_pct) FROM lemmas WHERE is_function = 0), 0) AS contentTotal,
       COALESCE((SELECT SUM(l.coverage_pct)
                   FROM lemmas l JOIN user_function uf ON uf.lemma_id = l.id
                  WHERE l.is_function = 1 AND uf.mastered = 1), 0) AS functionLearned,
       COALESCE((SELECT SUM(coverage_pct) FROM lemmas WHERE is_function = 1), 0) AS functionTotal`,
  );
  const stageRow = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM lemmas WHERE rank <= ? AND is_function = 0',
    stage,
  );
  const functionRow = await db.getFirstAsync<{ total: number; mastered: number }>(
    `SELECT (SELECT COUNT(*) FROM lemmas WHERE is_function = 1) AS total,
            (SELECT COUNT(*) FROM user_function uf JOIN lemmas l ON l.id = uf.lemma_id
              WHERE l.is_function = 1 AND uf.mastered = 1) AS mastered`,
  );
  const days = await db.getAllAsync<{ day: string }>('SELECT DISTINCT day FROM reviews ORDER BY day DESC LIMIT 400');
  const todayRow = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM reviews r JOIN lemmas l ON l.id = r.lemma_id
      WHERE r.day = ? AND l.is_function = 0`,
    today,
  );
  const totalRow = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM reviews r JOIN lemmas l ON l.id = r.lemma_id WHERE l.is_function = 0`,
  );
  const contentTotal = coverage?.contentTotal ?? 0;
  const functionTotal = coverage?.functionTotal ?? 0;
  const normalize = (value: number, total: number) => (total > 0 ? (100 * value) / total : 0);

  return {
    introduced: counts?.introduced ?? 0,
    learned: counts?.learned ?? 0,
    // Oturumun göstereceği tekrar kartları (bugün sırası gelenler + kısa aralıkla dönenler)
    due: progress.reviewRemaining - progress.reviewDeferred + progress.learningDue,
    newAvailable: progress.newAvailable,
    reviewedCoverage: normalize(coverage?.reviewed ?? 0, contentTotal),
    learnedCoverage: normalize(coverage?.learned ?? 0, contentTotal),
    streak: computeStreak(days.map((d) => d.day), now),
    weekActive: weekActiveCount(days.map((d) => d.day), now),
    daysSinceActive: daysSinceActive(days.map((d) => d.day), now),
    todayReviews: todayRow?.n ?? 0,
    totalReviews: totalRow?.n ?? 0,
    stageTotal: stageRow?.n ?? 0,
    functionMastered: functionRow?.mastered ?? 0,
    functionTotal: functionRow?.total ?? 0,
    functionCoverage: normalize(coverage?.functionLearned ?? 0, functionTotal),
  };
}

// ---------------------------------------------------------------- günün görevi

type QuestRow = {
  day: string;
  review_target: number;
  new_target: number;
  bonus_done: number;
  extra_done: number | null;
};

// Kök ailesi artık kendi gününde ek görev olarak gelir; pekiştirme
// Bağlam ve Edat turları arasında döner.
const BONUS_KINDS: BonusKind[] = ['context', 'functions'];

/** Quiz ve kök ailesi turu için destede gereken en az kelime. */
export const EXTRA_MIN_DECK = 4;

/**
 * Üç günlük döngü: takvim gününden hesaplanır (web ve uygulamada aynı gün,
 * aynı görev). 0: yalnızca günlük görev, 1: kök ailesi, 2: quiz.
 */
export function questExtraFor(date: Date): QuestExtra | null {
  const index = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const slot = ((index % 3) + 3) % 3;
  return slot === 1 ? 'roots' : slot === 2 ? 'quiz' : null;
}

/** Gün anahtarından sabit bir pekiştirme türü seçer (aynı gün aynı tur). */
function bonusKindFor(day: string): BonusKind {
  let sum = 0;
  for (let i = 0; i < day.length; i += 1) sum += day.charCodeAt(i);
  return BONUS_KINDS[sum % BONUS_KINDS.length];
}

/**
 * Günün görevini döndürür. Sayaçlar her seferinde gerçek verilerden
 * hesaplanır: tekrar adımı bugün sırası gelen kartları, yeni kelime adımı
 * bugün ilk kez çalışılan kelimeleri sayar. "Tekrar" puanıyla aynı kartın
 * yeniden gösterilmesi sayacı şişirmez; kısa aralıkla geri dönen kartlar
 * tamamlanmış görevi yeniden açmaz.
 */
export async function getDailyQuest(
  db: SQLiteDatabase,
  settings: Settings,
  now: Date = new Date(),
): Promise<DailyQuest> {
  const day = localDayKey(now);
  const progress = await getDayProgress(db, settings, now);
  const row = await db.getFirstAsync<QuestRow>(
    'SELECT day, review_target, new_target, bonus_done, extra_done FROM user_quests WHERE day = ?',
    day,
  );
  const tier = await getTierProgress(db, settings.stage);
  const extra = questExtraFor(now);
  const deckRow = extra
    ? await db.getFirstAsync<{ n: number }>(
        `SELECT COUNT(*) AS n FROM user_cards c JOIN lemmas l ON l.id = c.lemma_id WHERE ${ACTIVE_CARD_SQL}`,
      )
    : null;
  const extraAvailable = extra != null && (deckRow?.n ?? 0) >= EXTRA_MIN_DECK;
  const extraDone = (row?.extra_done ?? 0) === 1;

  const reviewTarget = Math.min(REVIEW_LIMIT, progress.reviewDone + progress.reviewRemaining);
  const newCap = Math.max(0, Math.min(settings.dailyNew, NEW_LIMIT));
  const newTarget = Math.min(newCap, progress.newDone + progress.newAvailable);
  const reviewDone = progress.reviewDone;
  const newDone = progress.newDone;

  if (!row || row.review_target !== reviewTarget || row.new_target !== newTarget) {
    // Yalnızca geçmiş kaydı için saklanır; hesaplamada kullanılmaz.
    await db.runAsync(
      `INSERT INTO user_quests(day, review_target, new_target) VALUES(?, ?, ?)
       ON CONFLICT(day) DO UPDATE SET review_target = excluded.review_target, new_target = excluded.new_target`,
      day,
      reviewTarget,
      newTarget,
    );
  }

  const bonusDone = (row?.bonus_done ?? 0) === 1;
  const coreDone = reviewDone >= reviewTarget && newDone >= newTarget;
  // "Gün tamam": az ama devamlı. Çalışılacak kelime yoksa pekiştirme turu yeter.
  const minTarget = Math.min(MIN_DAILY, reviewTarget + newTarget);
  const minDone = minTarget > 0 ? reviewDone + newDone >= minTarget : bonusDone;

  return {
    day,
    reviewTarget,
    newTarget,
    reviewDone,
    newDone,
    bonusDone,
    bonus: bonusKindFor(day),
    extra,
    extraAvailable,
    extraDone,
    coreDone,
    minTarget,
    minDone,
    completed: coreDone && bonusDone && (!extraAvailable || extraDone),
    newPaused: progress.newPaused,
    reviewDeferred: progress.reviewDeferred,
    stage: tier.tier,
    stageLearned: tier.learned,
    stageTotal: tier.total,
  };
}

/** Üç günlük döngünün ek görevi (kök ailesi / quiz) bitince çağrılır. */
export async function markQuestExtra(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  const day = localDayKey(now);
  await db.runAsync('INSERT OR IGNORE INTO user_quests(day) VALUES(?)', day);
  await db.runAsync('UPDATE user_quests SET extra_done = 1 WHERE day = ?', day);
}

/** Pekiştirme turu özetine ulaşıldığında çağrılır. */
export async function markQuestBonus(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  const day = localDayKey(now);
  await db.runAsync('INSERT OR IGNORE INTO user_quests(day) VALUES(?)', day);
  await db.runAsync('UPDATE user_quests SET bonus_done = 1 WHERE day = ?', day);
}

// ---------------------------------------------------------- tanıdık kelimeler

const FAMILIAR_CANDIDATE_SQL = `FROM lemmas l
       LEFT JOIN user_cards c ON c.lemma_id = l.id
      WHERE l.familiar_kind = 'tanidik' AND l.is_function = 0 AND l.rank <= ?
        AND (c.lemma_id IS NULL OR c.state = 0)
        AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)`;

/** Kademedeki, henüz işaretlenmemiş Türkçeden tanıdık kelimeler (yalnızca TR). */
export async function getFamiliarCandidates(
  db: SQLiteDatabase,
  settings: Pick<Settings, 'stage' | 'lang'>,
  limit = 50,
): Promise<LemmaRow[]> {
  if (settings.lang !== 'tr') return [];
  return db.getAllAsync<LemmaRow>(
    `SELECT ${LEMMA_COLUMNS_L} ${FAMILIAR_CANDIDATE_SQL} ORDER BY l.rank ASC LIMIT ?`,
    settings.stage,
    limit,
  );
}

export async function countFamiliarCandidates(
  db: SQLiteDatabase,
  settings: Pick<Settings, 'stage' | 'lang'>,
): Promise<number> {
  if (settings.lang !== 'tr') return 0;
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n ${FAMILIAR_CANDIDATE_SQL}`,
    settings.stage,
  );
  return row?.n ?? 0;
}

/**
 * Tanıdık kelimeyi işaretler. "Biliyorum": kelime "Öğrendim" listesine taşınır
 * ve tekrarlarda bir daha çıkmaz. "Emin değilim": "İyi" puanla kısa aralıkla
 * normal tekrara gelir. Görevin "Yeni kelime" sayacına sayılmaz.
 */
export async function confirmFamiliar(
  db: SQLiteDatabase,
  lemmaId: string,
  known: boolean,
  now: Date = new Date(),
): Promise<void> {
  if (known) {
    await markLearned(db, lemmaId, now);
    return;
  }
  await addCardIfMissing(db, lemmaId, now);
  const row = await db.getFirstAsync<StoredCard>(
    `SELECT ${CARD_COLUMNS} FROM user_cards WHERE lemma_id = ?`,
    lemmaId,
  );
  if (!row || row.state !== 0) return;
  await applyGrade(db, row, Rating.Good, now);
}

// ---------------------------------------------------------------- içerik

const LEMMA_COLUMNS =
  'id, rank, arabic, translit, root, category, pos_tr, pos_en, occurrences, coverage_pct, meaning_tr, meaning_en, is_function, familiar_kind, familiar_tr';

export async function getLemma(db: SQLiteDatabase, id: string): Promise<LemmaRow | null> {
  return db.getFirstAsync<LemmaRow>(`SELECT ${LEMMA_COLUMNS} FROM lemmas WHERE id = ?`, id);
}

const SEEN_LEMMA = `NOT EXISTS (SELECT 1 FROM user_cards c WHERE c.lemma_id = l.id)
  AND NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)
  AND NOT EXISTS (SELECT 1 FROM user_missed um WHERE um.lemma_id = l.id)`;

const NOT_LEARNED_LEMMA = 'NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)';

/** Gün içinde aynı kelimenin seçilmesi için gün sayısına göre deterministik seçim. */
async function pickLemma(
  db: SQLiteDatabase,
  condition: string,
  maxRank: number,
  dayOffset: number,
): Promise<LemmaRow | null> {
  const count = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM lemmas l
      WHERE l.rank <= ? AND l.is_function = 0 AND ${condition}`,
    maxRank,
  );
  const total = count?.n ?? 0;
  if (total === 0) return null;
  const offset = ((dayOffset % total) + total) % total;
  return db.getFirstAsync<LemmaRow>(
    `SELECT ${LEMMA_COLUMNS} FROM lemmas l
      WHERE l.rank <= ? AND l.is_function = 0 AND ${condition}
      ORDER BY l.rank ASC LIMIT 1 OFFSET ?`,
    maxRank,
    offset,
  );
}

/**
 * Günün kelimesi önce hiç görülmemiş (kart/öğrenilen/bilemediklerim dışında)
 * bir lemmadan seçilir. Kademedeki tüm kelimeler görüldüyse öğrenilmemiş
 * olanlardan, o da yoksa kademedeki herhangi bir kelimeden seçilir.
 */
export async function getWordOfDay(db: SQLiteDatabase, stage: number, now: Date = new Date()): Promise<LemmaRow | null> {
  const span = Math.max(10, Math.min(stage, 300));
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOffset = Math.floor((now.getTime() - start.getTime()) / 86400000);

  const unseen = await pickLemma(db, SEEN_LEMMA, span, dayOffset);
  if (unseen) return unseen;

  const notLearned = await pickLemma(db, NOT_LEARNED_LEMMA, span, dayOffset);
  if (notLearned) return notLearned;

  return pickLemma(db, '1 = 1', span, dayOffset);
}

export async function getSurahs(db: SQLiteDatabase): Promise<SurahRow[]> {
  return db.getAllAsync<SurahRow>(
    'SELECT number, name_arabic, name_latin, name_tr, name_en, verses_count, revelation_place, revelation_order FROM surahs ORDER BY number ASC',
  );
}

export async function getVerses(db: SQLiteDatabase, surah: number): Promise<VerseRow[]> {
  return db.getAllAsync<VerseRow>(
    'SELECT key, surah, ayah, text_uthmani, meal_tr, meal_en FROM verses WHERE surah = ? ORDER BY ayah ASC',
    surah,
  );
}

export async function getWordsOfVerse(db: SQLiteDatabase, verseKey: string): Promise<WordRow[]> {
  return db.getAllAsync<WordRow>(
    `SELECT w.id, w.verse_key, w.surah, w.ayah, w.position, w.surface, w.dy_start, w.gloss_tr, w.gloss_en,
            w.translit, w.lemma_id, l.meaning_tr, l.meaning_en, l.root,
            l.occurrences, l.translit AS lemma_translit, l.is_function
       FROM words w
       LEFT JOIN lemmas l ON l.id = w.lemma_id
      WHERE w.verse_key = ?
      ORDER BY w.position ASC`,
    verseKey,
  );
}

/** Bir sûrenin tüm kelimelerini tek sorguda getirir (okuma modu). */
export async function getWordsOfSurah(db: SQLiteDatabase, surah: number): Promise<WordRow[]> {
  return db.getAllAsync<WordRow>(
    `SELECT w.id, w.verse_key, w.surah, w.ayah, w.position, w.surface, w.dy_start, w.gloss_tr, w.gloss_en,
            w.translit, w.lemma_id, l.meaning_tr, l.meaning_en, l.root,
            l.occurrences, l.translit AS lemma_translit, l.is_function
       FROM words w
       LEFT JOIN lemmas l ON l.id = w.lemma_id
      WHERE w.surah = ?
      ORDER BY w.ayah ASC, w.position ASC`,
    surah,
  );
}

export async function getExampleVerse(db: SQLiteDatabase, lemmaId: string): Promise<ExampleVerse | null> {
  return db.getFirstAsync<ExampleVerse>(
    `SELECT w.verse_key, w.position, w.surface, w.dy_start, w.hl_tr, w.hl_en,
            v.text_uthmani, v.meal_tr, v.meal_en
       FROM words w JOIN verses v ON v.key = w.verse_key
      WHERE w.lemma_id = ?
      ORDER BY w.surah ASC, w.ayah ASC, w.position ASC
      LIMIT 1`,
    lemmaId,
  );
}

// ---------------------------------------------------------------- quiz

function pick<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function meaningOf(lemma: LemmaRow, lang: Lang): string {
  const primary = lang === 'tr' ? lemma.meaning_tr : lemma.meaning_en;
  const secondary = lang === 'tr' ? lemma.meaning_en : lemma.meaning_tr;
  return (primary || secondary || '').trim();
}

/**
 * Quiz sorularını üretir.
 * - Normal mod: önce tekrar edilmiş kartlar; havuz küçükse kademedeki kelimeler.
 *   "Öğrendim" işaretli kelimeler her iki havuzdan da çıkarılır.
 * - Meydan okuma (`challengeTier`): o kademedeki tüm kelimeler sorulabilir
 *   (öğrenilenler dâhil), amaç seviyeyi ölçmek.
 */
export async function buildQuiz(
  db: SQLiteDatabase,
  lang: Lang,
  stage: number,
  count = 10,
  challengeTier: number | null = null,
  options: { deckOnly?: boolean } = {},
): Promise<QuizQuestion[]> {
  const notLearned = 'NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)';
  let pool: LemmaRow[];
  let distractorPool: LemmaRow[] | null = null;

  if (options.deckOnly) {
    // Görev quizi: yalnızca kartlarımdaki ve yeni kelime olarak bekleyen kelimeler
    // sorulur; çeldiriciler kademeden de gelebilir.
    pool = await db.getAllAsync<LemmaRow>(
      `SELECT ${LEMMA_COLUMNS} FROM lemmas l WHERE l.id IN (${DECK_IDS_SQL}) ORDER BY RANDOM() LIMIT 60`,
    );
    const extra = await db.getAllAsync<LemmaRow>(
      `SELECT ${LEMMA_COLUMNS} FROM lemmas l
        WHERE l.rank <= ? AND l.is_function = 0 ORDER BY RANDOM() LIMIT 80`,
      Math.max(stage, 100),
    );
    distractorPool = [...pool, ...extra];
  } else if (challengeTier != null) {
    pool = await db.getAllAsync<LemmaRow>(
      `SELECT ${LEMMA_COLUMNS} FROM lemmas l
        WHERE l.rank <= ? AND l.is_function = 0
        ORDER BY RANDOM() LIMIT 200`,
      challengeTier,
    );
  } else {
    const learnedPool = await db.getAllAsync<LemmaRow>(
      `SELECT ${LEMMA_COLUMNS} FROM lemmas l
        WHERE l.id IN (SELECT lemma_id FROM user_cards WHERE reps > 0)
          AND l.rank <= ? AND l.is_function = 0 AND ${notLearned}
        ORDER BY RANDOM() LIMIT 120`,
      stage,
    );
    pool = learnedPool.length >= count + 4
      ? learnedPool
      : await db.getAllAsync<LemmaRow>(
          `SELECT ${LEMMA_COLUMNS} FROM lemmas l
            WHERE l.rank <= ? AND l.is_function = 0 AND ${notLearned}
            ORDER BY RANDOM() LIMIT 160`,
          Math.max(stage, 100),
        );
  }

  const seen = new Set<string>();
  const questions: QuizQuestion[] = [];

  for (const lemma of pool) {
    if (questions.length >= count) break;
    const answer = meaningOf(lemma, lang);
    if (!answer || seen.has(answer)) continue;
    seen.add(answer);

    const distractors: string[] = [];
    const others = distractorPool ?? pool;
    for (const other of pick(others, others.length)) {
      if (distractors.length >= 3) break;
      if (other.id === lemma.id) continue;
      const meaning = meaningOf(other, lang);
      if (!meaning || meaning === answer) continue;
      if (distractors.some((d) => d.toLowerCase() === meaning.toLowerCase())) continue;
      distractors.push(meaning);
    }
    if (distractors.length < 3) continue;

    const options = pick([answer, ...distractors], 4);
    questions.push({ lemma, options, answer });
  }

  return questions;
}

// ---------------------------------------------------------------- bağlam

interface ContextRow extends LemmaRow {
  verse_key: string;
  w_surah: number;
  w_ayah: number;
  position: number;
  surface: string;
  word_count: number;
  /** Diyanet âyet metnindeki kelime sırası (Abay yazısında boşluk için). */
  dy_start?: number | null;
  text_uthmani: string;
  meal_tr: string | null;
  meal_en: string | null;
  gloss_tr: string | null;
  gloss_en: string | null;
  hl_tr: string | null;
  hl_en: string | null;
}

/**
 * Bağlam (cloze) soruları üretir.
 * - Önce en az bir kez tekrar edilmiş kartlardan, sonra kademedeki kelimelerden hedef seçilir.
 * - Hedef kelime, gerçek bir ayet içinde boşluk bırakılarak sorulur.
 * - Seçenekler aynı ayetteki kelimelerden, yetmezse kademedeki diğer kelimelerden gelir.
 * - Öğrenilen kelimeler sorulmaz.
 * - Mealde karşılığı kalın gösterilebilen âyetler seçilir; kalın karşılık
 *   ipucu olmadan boşluğu bulmak çok zor. Hiçbir âyette karşılığı bulunamayan
 *   nadir kelimeler yine sorulur, ipucu olarak kelime-kelime anlamıyla.
 */
export async function buildContextQuestions(
  db: SQLiteDatabase,
  lang: Lang,
  stage: number,
  count = 10,
): Promise<ContextQuestion[]> {
  const maxRank = Math.max(stage, 100);
  const notLearned = 'NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)';
  const hl = lang === 'tr' ? 'hl_tr' : 'hl_en';
  const highlightable = `(w.${hl} IS NOT NULL
         OR NOT EXISTS (SELECT 1 FROM words wx WHERE wx.lemma_id = l.id AND wx.${hl} IS NOT NULL))`;
  const select = `SELECT l.*, w.verse_key AS verse_key, w.surah AS w_surah, w.ayah AS w_ayah,
                         w.position AS position, w.surface AS surface, w.dy_start AS dy_start,
                         (SELECT COUNT(*) FROM words w3 WHERE w3.verse_key = w.verse_key) AS word_count,
                         v.text_uthmani AS text_uthmani, v.meal_tr AS meal_tr, v.meal_en AS meal_en,
                         w.gloss_tr AS gloss_tr, w.gloss_en AS gloss_en,
                         w.hl_tr AS hl_tr, w.hl_en AS hl_en`;
  const from = `FROM lemmas l
                  JOIN words w ON w.lemma_id = l.id
                  JOIN verses v ON v.key = w.verse_key
                 WHERE l.category IN ('noun', 'verb')
                   AND l.is_function = 0
                   AND l.rank <= ?
                   AND length(l.arabic) > 2
                   AND ${notLearned}
                   AND length(w.surface) > 1
                   AND ${highlightable}
                   AND (SELECT COUNT(*) FROM words w2 WHERE w2.verse_key = w.verse_key) BETWEEN 4 AND 24`;

  const reviewed = await db.getAllAsync<ContextRow>(
    `${select} ${from}
       AND l.id IN (SELECT lemma_id FROM user_cards WHERE reps > 0)
     ORDER BY RANDOM() LIMIT 80`,
    maxRank,
  );
  const general = await db.getAllAsync<ContextRow>(
    `${select} ${from} ORDER BY RANDOM() LIMIT 160`,
    maxRank,
  );

  const questions: ContextQuestion[] = [];
  const used = new Set<string>();
  const usedVerses = new Set<string>();
  let fallbackSurfaces: string[] | null = null;

  for (const row of [...reviewed, ...general]) {
    if (questions.length >= count) break;
    if (used.has(row.id) || usedVerses.has(row.verse_key)) continue;
    const meaning = meaningOf(row, lang);
    if (!meaning) continue;
    const blankAt = clozePosition(row);
    if (blankAt == null || !clozeSplit(row.text_uthmani, blankAt, clozeWordCount(row))) continue;

    const distractors: string[] = [];
    const addDistractor = (surface: string) => {
      const value = surface.trim();
      if (!value || value === row.surface) return;
      if (distractors.some((d) => d === value)) return;
      if (distractors.length < 3) distractors.push(value);
    };

    const verseWords = await db.getAllAsync<{ surface: string }>(
      `SELECT DISTINCT surface FROM words
        WHERE verse_key = ? AND length(surface) > 1
        ORDER BY RANDOM() LIMIT 12`,
      row.verse_key,
    );
    for (const word of verseWords) addDistractor(word.surface);

    if (distractors.length < 3) {
      if (fallbackSurfaces == null) {
        const rows = await db.getAllAsync<{ surface: string }>(
          `SELECT DISTINCT w.surface AS surface
             FROM words w JOIN lemmas l ON l.id = w.lemma_id
            WHERE l.rank <= ? AND length(w.surface) > 1
            ORDER BY RANDOM() LIMIT 60`,
          maxRank,
        );
        fallbackSurfaces = rows.map((r) => r.surface);
      }
      for (const surface of fallbackSurfaces) addDistractor(surface);
    }

    if (distractors.length < 3) continue;

    used.add(row.id);
    usedVerses.add(row.verse_key);
    const { meal, highlight: mealHighlight } = mealWithHighlight(row, lang);
    const gloss = (lang === 'tr' ? row.gloss_tr || row.gloss_en : row.gloss_en || row.gloss_tr)?.trim();
    questions.push({
      lemma: row,
      verseKey: row.verse_key,
      surah: row.w_surah,
      ayah: row.w_ayah,
      text: row.text_uthmani,
      mealTr: row.meal_tr,
      mealEn: row.meal_en,
      meal,
      mealHighlight,
      hint: mealHighlight ? null : gloss || meaning,
      position: blankAt,
      answer: row.surface,
      options: pick([row.surface, ...distractors], 4),
    });
  }

  return questions;
}

/**
 * Ayet metnini, verilen kelime konumunda boşluk bırakacak şekilde ikiye böler.
 * Durak işaretleri (tek karakterli semboller) kelime sayılmaz; böylece
 * `words.position` ile âyet metnindeki sıra eşleşir.
 */
/**
 * Boşluk doldurmada kelimenin âyet metnindeki sırası. Diyanet imlâsında
 * kelime bölünmesi biraz farklıdır (ör. "يَا" ayrı yazılır); sıra o metne göre
 * önceden hesaplanmıştır. İki Diyanet kelimesine yayılan nadir parçalar
 * (يَٓا اَيُّهَا) boşluk sorusu olmaz.
 */
export function clozePosition(row: { position: number; dy_start?: number | null; surface?: string | null }): number | null {
  if (activeScript !== 'abay') return row.position;
  if (!row.dy_start || (row.surface ?? '').includes(' ')) return null;
  return row.dy_start;
}

/** Âyetteki kelime sayısı denetimi yalnızca Arap imlâsının kelime tablosuyla yapılır. */
function clozeWordCount(row: { word_count: number }): number | undefined {
  return activeScript === 'abay' ? undefined : row.word_count;
}

export function clozeSplit(
  text: string,
  position: number,
  wordCount?: number,
): { before: string; after: string; word: string } | null {
  const tokens = text.split(/\s+/).filter(Boolean);
  const totalWords = tokens.reduce((total, token) => (token.length > 1 ? total + 1 : total), 0);
  if (wordCount != null && totalWords !== wordCount) return null;
  let wordIndex = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].length <= 1) continue;
    wordIndex += 1;
    if (wordIndex === position) {
      return {
        before: tokens.slice(0, i).join(' '),
        after: tokens.slice(i + 1).join(' '),
        word: tokens[i],
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------- ters bağlam

interface ReverseRow extends LemmaRow {
  verse_key: string;
  w_surah: number;
  w_ayah: number;
  position: number;
  surface: string;
  word_count: number;
  /** Diyanet âyet metnindeki kelime sırası (Abay yazısında boşluk için). */
  dy_start?: number | null;
  text_uthmani: string;
  meal_tr: string | null;
  meal_en: string | null;
}

const MEAL_STOPWORDS = new Set([
  'bir', 've', 'bu', 'su', 'şu', 'o', 'da', 'de', 'ki', 'ne', 'en', 'daha', 'çok',
  'olan', 'her', 'ama', 'fakat', 'ancak', 'onlar', 'biz', 'siz', 'ben', 'sen',
  'var', 'yok', 'mi', 'mı', 'mu', 'mü', 'için', 'ile', 'gibi', 'kadar', 'sonra',
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'that',
  'this', 'those', 'these', 'he', 'she', 'it', 'they', 'we', 'you', 'i', 'is',
  'are', 'was', 'were', 'be', 'by', 'as', 'at', 'from', 'but', 'not', 'no', 'so',
  'if', 'then', 'than', 'their', 'his', 'her', 'its', 'our', 'your', 'my', 'me',
  'him', 'them', 'us', 'who', 'which', 'what', 'when', 'where', 'how', 'all',
]);

function lowerForMatch(value: string, lang: Lang): string {
  if (lang === 'tr') return value.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
  return value.toLowerCase();
}

function isMealWordChar(ch: string): boolean {
  return /[0-9A-Za-zÇĞİÖŞÜçğıöşüÀ-ÖØ-öø-ÿĀ-ž'’]/.test(ch);
}

/**
 * Meal içinde kelimenin/ifadenin geçtiği yeri bulur. Sadece tam kelime
 * sınırlarında eşleşir; böylece "Allah" ifadesi "Allah'a" içinde yanlışlıkla
 * boşaltılmaz.
 */
export function findMealBlank(
  meal: string,
  phrase: string,
  lang: Lang,
  preferredRatio?: number,
): { start: number; end: number; text: string } | null {
  const clean = phrase.trim();
  if (clean.length < 3) return null;
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(clean)) return null;
  if (MEAL_STOPWORDS.has(lowerForMatch(clean, 'tr')) || MEAL_STOPWORDS.has(lowerForMatch(clean, 'en'))) {
    return null;
  }

  const hay = lowerForMatch(meal, lang);
  const needle = lowerForMatch(clean, lang);
  let from = 0;
  let best: { start: number; end: number; text: string } | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  while (from <= hay.length - needle.length) {
    const index = hay.indexOf(needle, from);
    if (index < 0) break;
    const before = index > 0 ? meal[index - 1] : '';
    const after = index + clean.length < meal.length ? meal[index + clean.length] : '';
    if ((!before || !isMealWordChar(before)) && (!after || !isMealWordChar(after))) {
      if (preferredRatio == null) {
        return {
          start: index,
          end: index + clean.length,
          text: meal.slice(index, index + clean.length),
        };
      }
      const ratio = index / Math.max(1, meal.length);
      const distance = Math.abs(ratio - preferredRatio);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = {
          start: index,
          end: index + clean.length,
          text: meal.slice(index, index + clean.length),
        };
      }
    }
    from = index + 1;
  }
  return best;
}

/**
 * Ters bağlam soruları: Arapça kelime/ayet görünür, mealde o kelimenin
 * Türkçe (veya İngilizce) karşılığı boş bırakılır. Seçenekler hedef dildeki
 * karşılıklardan oluşur.
 */
export async function buildReverseContextQuestions(
  db: SQLiteDatabase,
  lang: Lang,
  stage: number,
  count = 10,
): Promise<ReverseContextQuestion[]> {
  const maxRank = Math.max(stage, 100);
  const notLearned = 'NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)';
  const select = `SELECT l.*, w.verse_key AS verse_key, w.surah AS w_surah, w.ayah AS w_ayah,
                         w.position AS position, w.surface AS surface, w.dy_start AS dy_start,
                         (SELECT COUNT(*) FROM words w3 WHERE w3.verse_key = w.verse_key) AS word_count,
                         v.text_uthmani AS text_uthmani, v.meal_tr AS meal_tr, v.meal_en AS meal_en`;
  const from = `FROM lemmas l
                  JOIN words w ON w.lemma_id = l.id
                  JOIN verses v ON v.key = w.verse_key
                 WHERE l.category IN ('noun', 'verb')
                   AND l.is_function = 0
                   AND l.rank <= ?
                   AND length(l.arabic) > 2
                   AND ${notLearned}
                   AND length(w.surface) > 1
                   AND (SELECT COUNT(*) FROM words w2 WHERE w2.verse_key = w.verse_key) BETWEEN 4 AND 24
                   AND (v.meal_tr IS NOT NULL OR v.meal_en IS NOT NULL)`;

  const reviewed = await db.getAllAsync<ReverseRow>(
    `${select} ${from}
       AND l.id IN (SELECT lemma_id FROM user_cards WHERE reps > 0)
     ORDER BY RANDOM() LIMIT 80`,
    maxRank,
  );
  const general = await db.getAllAsync<ReverseRow>(
    `${select} ${from} ORDER BY RANDOM() LIMIT 160`,
    maxRank,
  );
  const rows = [...reviewed, ...general];

  const questions: ReverseContextQuestion[] = [];
  const used = new Set<string>();
  const usedVerses = new Set<string>();

  for (const row of rows) {
    if (questions.length >= count) break;
    if (used.has(row.id) || usedVerses.has(row.verse_key)) continue;
    const blankAt = clozePosition(row);
    if (blankAt == null || !clozeSplit(row.text_uthmani, blankAt, clozeWordCount(row))) continue;

    const meal = lang === 'tr' ? row.meal_tr : row.meal_en;
    if (!meal) continue;
    const meaning = meaningOf(row, lang);
    // Arapça kelimenin ayet içindeki konumu, mealdeki boşluğun yerini tahmin
    // etmek için kullanılır; böylece aynı kelime mealde birkaç kez geçse de
    // hedefe en yakın geçiş boşaltılır.
    const ratio = (row.position - 1) / Math.max(1, row.word_count - 1);
    const blank = meaning ? findMealBlank(meal, meaning, lang, ratio) : null;
    if (!blank) continue;

    const answer = blank.text.trim();
    if (answer.length < 3) continue;
    const answerKey = lowerForMatch(answer, lang);
    const distractors: string[] = [];
    const addDistractor = (candidate: string | null | undefined) => {
      const value = (candidate ?? '').trim();
      if (value.length < 2 || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(value)) return;
      const key = lowerForMatch(value, lang);
      if (key === answerKey) return;
      if (key.includes(answerKey) || answerKey.includes(key)) return;
      if (distractors.some((d) => lowerForMatch(d, lang) === key)) return;
      if (distractors.length < 3) distractors.push(value);
    };

    const meaningColumn = lang === 'tr' ? 'meaning_tr' : 'meaning_en';
    const verseMeanings = await db.getAllAsync<{ value: string | null }>(
      `SELECT DISTINCT l2.${meaningColumn} AS value
         FROM words w2 JOIN lemmas l2 ON l2.id = w2.lemma_id
        WHERE w2.verse_key = ? AND l2.${meaningColumn} IS NOT NULL`,
      row.verse_key,
    );
    for (const word of verseMeanings) addDistractor(word.value);

    if (distractors.length < 3) {
      for (const other of rows) {
        addDistractor(meaningOf(other, lang));
        if (distractors.length >= 3) break;
      }
    }
    if (distractors.length < 3) continue;

    used.add(row.id);
    usedVerses.add(row.verse_key);
    questions.push({
      lemma: row,
      verseKey: row.verse_key,
      surah: row.w_surah,
      ayah: row.w_ayah,
      text: row.text_uthmani,
      position: blankAt,
      surface: row.surface,
      meal,
      mealBefore: meal.slice(0, blank.start),
      mealAfter: meal.slice(blank.end),
      answer,
      options: pick([answer, ...distractors], 4),
    });
  }

  return questions;
}

// ---------------------------------------------------------------- kök ailesi

export type RootQuestionKind = 'core' | 'word';

export interface RootFamilyMember {
  arabic: string;
  translit: string | null;
  meaning_tr: string | null;
  meaning_en: string | null;
  rank: number;
}

export interface RootVerse {
  key: string;
  surah: number;
  ayah: number;
  text: string;
  /** Kelimenin âyet metnindeki sırası (kalın gösterim için); bulunamazsa null. */
  position: number | null;
  meal: string;
  mealHighlight: MealSpan | null;
}

export interface RootQuestion {
  kind: RootQuestionKind;
  /** 'core' için kökün temsilcisi, 'word' için sorulan kelime. */
  lemma: LemmaRow;
  root: string;
  /** Kökün çekirdek anlamı (her iki soru tipinde de gösterilir). */
  core: string;
  familyCount: number;
  family: RootFamilyMember[];
  /** 'core': anlamlar; 'word': Arapça kelimeler. */
  options: string[];
  answer: string;
  verse: RootVerse | null;
}

/** Anlam olarak kullanılabilir mi? (bozuk/kısa gloss'ları eler) */
function usableMeaning(value: string): boolean {
  const clean = value.trim();
  if (clean.length < 3) return false;
  return /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(clean);
}

/** Şık olarak kullanılabilecek anlam: tek anlamlı ve kısa olmalı. */
function optionMeaningOk(value: string): boolean {
  if (!usableMeaning(value)) return false;
  if (value.trim().length > 48) return false;
  return !/[,;:()[\]/0-9]/.test(value);
}

function normalizeMeaning(value: string, lang: Lang): string {
  return (lang === 'tr' ? lowerForMatch(value, 'tr') : value.toLowerCase())
    .replace(/[^A-Za-zÇĞİÖŞÜçğıöşü\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * İki anlam birbirini ele veriyor mu? Aynı/İç içe anlamlar ve "sakınmak" /
 * "sakınan" gibi aynı gövdeden türeyen şıklar birlikte kullanılmaz.
 */
function meaningsOverlap(a: string, b: string, lang: Lang): boolean {
  const x = normalizeMeaning(a, lang);
  const y = normalizeMeaning(b, lang);
  if (!x || !y) return true;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  let shared = 0;
  const limit = Math.min(x.length, y.length);
  while (shared < limit && x[shared] === y[shared]) shared += 1;
  return shared >= 4;
}

/**
 * Kökün çekirdek anlamını seçer: mümkünse sık geçen bir fiil, yoksa en sık
 * geçen aile üyesi. Çekirdek anlam, kökün geri kalanını tahmin etmeye yarar.
 */
function pickRootCore(
  family: LemmaRow[],
  lang: Lang,
): { source: LemmaRow; core: string } | null {
  const usable = family.filter((member) => optionMeaningOk(meaningOf(member, lang)));
  if (usable.length === 0) return null;

  const maxOccurrences = usable.reduce((max, member) => Math.max(max, member.occurrences), 0);
  const verbs = usable.filter(
    (member) => member.category === 'verb' && member.occurrences >= maxOccurrences * 0.25,
  );
  const pool = verbs.length > 0 ? verbs : usable;
  const source = pool.reduce((best, member) => {
    if (member.occurrences > best.occurrences) return member;
    if (member.occurrences === best.occurrences && member.rank < best.rank) return member;
    return best;
  });

  const core = meaningOf(source, lang).trim();
  return optionMeaningOk(core) ? { source, core } : null;
}

function toFamilyMember(member: LemmaRow): RootFamilyMember {
  return {
    arabic: member.arabic,
    translit: member.translit,
    meaning_tr: member.meaning_tr,
    meaning_en: member.meaning_en,
    rank: member.rank,
  };
}

/** Cevap sonrası aile haritası: sık geçen üyeler önce, odak kelime her zaman dâhil. */
function familyPreview(family: LemmaRow[], focus: LemmaRow, limit = 6): RootFamilyMember[] {
  const sorted = [...family].sort(
    (a, b) => b.occurrences - a.occurrences || a.rank - b.rank,
  );
  const list = sorted.slice(0, limit);
  if (!list.some((member) => member.id === focus.id)) {
    list[list.length - 1] = focus;
  }
  return list.map(toFamilyMember);
}

/**
 * "Anlamdan kelimeye" sorusu: anlamı verilir, aynı kökten doğru kelime istenir.
 * Şıkların hepsi aynı kökten olduğu için harf eşleştirme işe yaramaz; kalıbı
 * bilmek gerekir. Aynı anlamı taşıyan ikinci bir aile üyesi varsa soru atlanır.
 */
function buildWordQuestion(
  family: LemmaRow[],
  targets: LemmaRow[],
  lang: Lang,
): { target: LemmaRow; options: string[] } | null {
  const clean = family.filter(
    (member) => member.occurrences >= 3 && optionMeaningOk(meaningOf(member, lang)),
  );

  for (const target of pick(targets, targets.length)) {
    const meaning = meaningOf(target, lang);
    const ambiguous = clean.some(
      (member) =>
        member.id !== target.id &&
        meaningsOverlap(meaning, meaningOf(member, lang), lang),
    );
    if (ambiguous) continue;

    const siblings = Array.from(
      new Set(family.filter((member) => member.id !== target.id).map((member) => member.arabic)),
    ).filter((arabic) => arabic !== target.arabic);
    if (siblings.length < 2) continue;

    const chosen = pick(siblings, 3);
    return {
      target,
      options: pick([target.arabic, ...chosen], chosen.length + 1),
    };
  }

  return null;
}

async function rootVerse(
  db: SQLiteDatabase,
  lemmaId: string,
  lang: Lang,
): Promise<RootVerse | null> {
  const rows = await db.getAllAsync<{
    verse_key: string;
    surah: number;
    ayah: number;
    text_uthmani: string;
    meal_tr: string | null;
    meal_en: string | null;
    word_count: number;
    position: number;
    surface: string;
    dy_start: number | null;
    hl_tr: string | null;
    hl_en: string | null;
  }>(
    `SELECT w.verse_key AS verse_key, w.surah AS surah, w.ayah AS ayah,
            w.position AS position, w.surface AS surface, w.dy_start AS dy_start,
            w.hl_tr AS hl_tr, w.hl_en AS hl_en,
            v.text_uthmani AS text_uthmani, v.meal_tr AS meal_tr, v.meal_en AS meal_en,
            (SELECT COUNT(*) FROM words w3 WHERE w3.verse_key = w.verse_key) AS word_count
       FROM words w
       JOIN verses v ON v.key = w.verse_key
      WHERE w.lemma_id = ?
      ORDER BY RANDOM() LIMIT 8`,
    lemmaId,
  );
  for (const row of rows) {
    if (row.word_count < 4 || row.word_count > 22) continue;
    const { meal, highlight } = mealWithHighlight(
      lang === 'tr' ? { ...row, meal_en: null } : { ...row, meal_tr: null },
      lang,
    );
    if (!meal) continue;
    const position = clozePosition(row);
    const found = position == null ? null : clozeSplit(row.text_uthmani, position, clozeWordCount(row));
    return {
      key: row.verse_key,
      surah: row.surah,
      ayah: row.ayah,
      text: row.text_uthmani,
      position: found ? position : null,
      meal,
      mealHighlight: highlight,
    };
  }
  return null;
}

/**
 * Kök soruları üretir. İki tip karışık gelir:
 *  - `core`: kök + aile kelimeleri verilir, kökün çekirdek anlamı sorulur.
 *    Şıklar farklı köklerden gelir; böylece tek doğru cevap olur.
 *  - `word`: bir anlam verilir, o anlamdaki aile kelimesi sorulur. Şıkların
 *    hepsi aynı kökten olduğu için harf eşleştirme işe yaramaz.
 * Öğrendiklerim listesindeki kelimeler hedef olarak sorulmaz.
 */
export async function buildRootQuestions(
  db: SQLiteDatabase,
  lang: Lang,
  stage: number,
  count = 10,
  options: { deckOnly?: boolean } = {},
): Promise<RootQuestion[]> {
  const maxRank = Math.max(stage, 100);
  const notLearned = 'NOT EXISTS (SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id)';
  const from = `FROM lemmas l
                 WHERE l.category IN ('noun', 'verb')
                   AND l.is_function = 0
                   AND l.root IS NOT NULL
                   AND TRIM(l.root) <> ''
                   AND l.rank <= ?
                   AND length(l.arabic) > 2
                   AND l.meaning_tr IS NOT NULL
                   AND length(TRIM(l.meaning_tr)) >= 3
                   AND ${notLearned}`;

  // Görev turu: kökler yalnızca kartlarımdaki/yeni kelime listesindeki
  // kelimelerden seçilir; "hangi kelime" sorularında da bunlar sorulur.
  const deckIds = options.deckOnly
    ? new Set(
        (await db.getAllAsync<{ lemma_id: string }>(DECK_IDS_SQL)).map((r) => r.lemma_id),
      )
    : null;
  const reviewed = deckIds
    ? await db.getAllAsync<LemmaRow>(
        `SELECT l.* FROM lemmas l
          WHERE l.id IN (${DECK_IDS_SQL})
            AND l.category IN ('noun', 'verb') AND l.root IS NOT NULL AND TRIM(l.root) <> ''
          ORDER BY RANDOM() LIMIT 80`,
      )
    : await db.getAllAsync<LemmaRow>(
        `SELECT l.* ${from}
           AND l.id IN (SELECT lemma_id FROM user_cards WHERE reps > 0)
         ORDER BY RANDOM() LIMIT 60`,
        maxRank,
      );
  const general = deckIds
    ? []
    : await db.getAllAsync<LemmaRow>(`SELECT l.* ${from} ORDER BY RANDOM() LIMIT 160`, maxRank);

  const pool: LemmaRow[] = [];
  const poolIds = new Set<string>();
  for (const row of [...reviewed, ...general]) {
    if (poolIds.has(row.id)) continue;
    poolIds.add(row.id);
    pool.push(row);
  }

  // "core" sorularında çeldirici olacak çekirdek anlamlar: kademedeki kökler.
  const stageRows = await db.getAllAsync<LemmaRow>(
    `SELECT l.* FROM lemmas l
      WHERE l.rank <= ?
        AND l.is_function = 0
        AND l.category IN ('noun', 'verb')
        AND l.root IS NOT NULL
        AND TRIM(l.root) <> ''
        AND l.meaning_tr IS NOT NULL`,
    maxRank,
  );
  const stageByRoot = new Map<string, LemmaRow[]>();
  for (const row of stageRows) {
    const root = row.root ?? '';
    if (!root) continue;
    const list = stageByRoot.get(root);
    if (list) list.push(row);
    else stageByRoot.set(root, [row]);
  }
  const corePool: { root: string; core: string; category: string }[] = [];
  for (const [root, members] of stageByRoot) {
    const picked = pickRootCore(members, lang);
    if (picked) corePool.push({ root, core: picked.core, category: picked.source.category });
  }

  const questions: RootQuestion[] = [];
  const usedRoots = new Set<string>();
  const familyCache = new Map<string, (LemmaRow & { learned: number })[]>();

  for (const row of pool) {
    if (questions.length >= count) break;
    const root = row.root ?? '';
    if (!root || usedRoots.has(root)) continue;

    let family = familyCache.get(root);
    if (!family) {
      family = await db.getAllAsync<LemmaRow & { learned: number }>(
        `SELECT l.*,
                EXISTS(SELECT 1 FROM user_learned ul WHERE ul.lemma_id = l.id) AS learned
           FROM lemmas l
          WHERE l.root = ?
            AND l.category IN ('noun', 'verb')
            AND l.is_function = 0
          ORDER BY rank`,
        root,
      );
      familyCache.set(root, family);
    }
    if (family.length < 2) continue;

    const coreInfo = pickRootCore(family, lang);
    if (!coreInfo) continue;

    const makeCore = async (): Promise<RootQuestion | null> => {
      const desired = coreInfo.source.category;
      const others = corePool.filter(
        (entry) => entry.root !== root && !meaningsOverlap(entry.core, coreInfo.core, lang),
      );
      const ordered = [
        ...pick(others.filter((entry) => entry.category === desired), others.length),
        ...pick(others.filter((entry) => entry.category !== desired), others.length),
      ];

      const distractors: string[] = [];
      const seen = new Set<string>();
      for (const entry of ordered) {
        if (distractors.length >= 3) break;
        const key = normalizeMeaning(entry.core, lang);
        if (seen.has(key)) continue;
        if (distractors.some((other) => meaningsOverlap(other, entry.core, lang))) continue;
        seen.add(key);
        distractors.push(entry.core);
      }
      if (distractors.length < 2) return null;

      return {
        kind: 'core',
        lemma: coreInfo.source,
        root,
        core: coreInfo.core,
        familyCount: family.length,
        family: familyPreview(family, coreInfo.source),
        options: pick([coreInfo.core, ...distractors], distractors.length + 1),
        answer: coreInfo.core,
        verse: await rootVerse(db, coreInfo.source.id, lang),
      };
    };

    const makeWord = async (): Promise<RootQuestion | null> => {
      const targets = family.filter(
        (member) => member.learned === 0 && (!deckIds || deckIds.has(member.id)),
      );
      const built = buildWordQuestion(family, targets, lang);
      if (!built) return null;
      return {
        kind: 'word',
        lemma: built.target,
        root,
        core: coreInfo.core,
        familyCount: family.length,
        family: familyPreview(family, built.target),
        options: built.options,
        answer: built.target.arabic,
        verse: await rootVerse(db, built.target.id, lang),
      };
    };

    const preferWord = questions.length % 2 === 1;
    const question = preferWord
      ? (await makeWord()) ?? (await makeCore())
      : (await makeCore()) ?? (await makeWord());
    if (!question) continue;

    usedRoots.add(root);
    questions.push(question);
  }

  return questions;
}


// ------------------------------------------------------- edatlar ve zamirler

export interface FunctionQuestion {
  lemma: LemmaRow;
  verseKey: string;
  surah: number;
  ayah: number;
  text: string;
  meal: string;
  /** Mealde edatın/zamirin karşılığı (cevaptan sonra kalın gösterilir). */
  mealHighlight: MealSpan | null;
  position: number;
  surface: string;
  answer: string;
  options: string[];
  /** Bu kelimenin tüm işlevleri (ayet örnekleriyle birlikte). */
  senses: { meaning: string; verseKey: string }[];
  /** Daha önce "öğrendim" olarak işaretlendi mi? */
  mastered: boolean;
}

interface FunctionCandidate extends LemmaRow {
  sense_meaning: string;
  verse_key: string;
  position: number;
  w_surah: number;
  w_ayah: number;
  text_uthmani: string;
  meal_tr: string | null;
  meal_en: string | null;
  surface: string | null;
  word_count: number;
  /** Diyanet âyet metnindeki kelime sırası (Abay yazısında boşluk için). */
  dy_start?: number | null;
  hl_tr: string | null;
  hl_en: string | null;
  /** Kelime satırının lemması; önek edatlarda gövdenin lemmasıdır. */
  w_lemma: string | null;
  mastered: number;
}

const TURKISH_VOWELS = /[aeıioöuüâîû]/g;

/**
 * İşlev karşılıklarını gruplar: "den"/"dan", "e"/"a" gibi aynı ekin
 * ses uyumu varyantları tek seçenek olarak gösterilir.
 */
function senseKey(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-zçğıöşü ]/g, ' ')
    .replace(TURKISH_VOWELS, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface SenseGroup {
  key: string;
  label: string;
}

function senseGroups(meanings: string[]): SenseGroup[] {
  const seen = new Map<string, SenseGroup>();
  for (const raw of meanings) {
    const label = raw.trim();
    if (!label) continue;
    const key = senseKey(label);
    if (!seen.has(key)) seen.set(key, { key, label });
  }
  return Array.from(seen.values());
}

/** Aynı kelimenin bağlamsal işlevlerini (ayet örnekleriyle) getirir. */
export async function getFunctionSenses(
  db: SQLiteDatabase,
  lemmaId: string,
  lang: Lang,
): Promise<{ meaning: string; verseKey: string }[]> {
  return db.getAllAsync<{ meaning: string; verseKey: string }>(
    `SELECT meaning, verse_key AS verseKey
       FROM function_senses
      WHERE lemma_id = ? AND lang = ?
      ORDER BY reviewed DESC, verse_key ASC`,
    lemmaId,
    lang,
  );
}

/**
 * Edat/zamir turu: gerçek bir ayette vurgulanan işlev kelimesinin o bağlamdaki
 * karşılığını sorar. Aynı kelimenin farklı işlevleri seçenek olarak gelir;
 * böylece "her ayette aynı anlama gelmez" doğrudan görülür.
 */
export async function buildFunctionQuestions(
  db: SQLiteDatabase,
  lang: Lang,
  count = 10,
): Promise<FunctionQuestion[]> {
  let rows: FunctionCandidate[];
  try {
    rows = await db.getAllAsync<FunctionCandidate>(
      `SELECT l.id, l.rank, l.arabic, l.translit, l.root, l.category,
              l.pos_tr, l.pos_en, l.occurrences, l.coverage_pct,
              l.meaning_tr, l.meaning_en, l.is_function,
              s.meaning AS sense_meaning, s.verse_key AS verse_key, s.position AS position,
              v.surah AS w_surah, v.ayah AS w_ayah, v.text_uthmani AS text_uthmani,
              v.meal_tr AS meal_tr, v.meal_en AS meal_en,
              w.surface AS surface, w.dy_start AS dy_start, w.hl_tr AS hl_tr, w.hl_en AS hl_en,
              w.lemma_id AS w_lemma,
              (SELECT COUNT(*) FROM words w3 WHERE w3.verse_key = w.verse_key) AS word_count,
              COALESCE(uf.mastered, 0) AS mastered
         FROM function_senses s
         JOIN lemmas l ON l.id = s.lemma_id
         JOIN verses v ON v.key = s.verse_key
         LEFT JOIN words w ON w.verse_key = s.verse_key AND w.position = s.position
         LEFT JOIN user_function uf ON uf.lemma_id = l.id
        WHERE s.lang = ? AND l.is_function = 1
        ORDER BY COALESCE(uf.mastered, 0) ASC, s.reviewed DESC, RANDOM()
        LIMIT 240`,
      lang,
    );
  } catch {
    return [];
  }
  if (rows.length === 0) return [];

  const senseRows = await db.getAllAsync<{ lemma_id: string; meaning: string; verse_key: string }>(
    `SELECT lemma_id, meaning, verse_key FROM function_senses WHERE lang = ?`,
    lang,
  );
  const sensesByLemma = new Map<string, { meaning: string; verseKey: string }[]>();
  for (const row of senseRows) {
    const list = sensesByLemma.get(row.lemma_id);
    if (list) list.push({ meaning: row.meaning, verseKey: row.verse_key });
    else sensesByLemma.set(row.lemma_id, [{ meaning: row.meaning, verseKey: row.verse_key }]);
  }

  // Tüm işlev kelimelerinin karşılıkları: yetmeyen seçenekleri doldurmak için.
  const allGroups = senseGroups(senseRows.map((row) => row.meaning));
  const fillers = pick(allGroups, Math.min(allGroups.length, 40));

  const questions: FunctionQuestion[] = [];
  const usedVerses = new Set<string>();
  const perLemma = new Map<string, number>();
  const answersByLemma = new Map<string, Set<string>>();

  for (const row of rows) {
    if (questions.length >= count) break;
    if ((perLemma.get(row.id) ?? 0) >= 2) continue;
    if (usedVerses.has(row.verse_key)) continue;
    if (!row.surface) continue;

    const blankAt = clozePosition(row);
    const split = blankAt == null ? null : clozeSplit(row.text_uthmani, blankAt, clozeWordCount(row));
    if (!split) continue;

    const answer = row.sense_meaning.trim();
    if (!answer) continue;

    const answerKey = senseKey(answer);
    const seenAnswers = answersByLemma.get(row.id) ?? new Set<string>();
    if (seenAnswers.has(answerKey)) continue;

    const lemmaMeanings = (sensesByLemma.get(row.id) ?? []).map((sense) => sense.meaning);
    const lemmaGroups = senseGroups([...lemmaMeanings, answer]);
    const correct = lemmaGroups.find((group) => group.key === answerKey);
    if (!correct) continue;

    const distractors: SenseGroup[] = [];
    const taken = new Set<string>([correct.key]);
    for (const group of lemmaGroups) {
      if (distractors.length >= 3) break;
      if (taken.has(group.key)) continue;
      taken.add(group.key);
      distractors.push(group);
    }
    for (const group of fillers) {
      if (distractors.length >= 3) break;
      if (taken.has(group.key)) continue;
      taken.add(group.key);
      distractors.push(group);
    }
    if (distractors.length < 2) continue;

    // Önek edatlarda (وَ، لِ، بِ…) kelimenin meal vurgusu gövdeye aittir
    // (ör. وَنَذْكُرَكَ → "analım"); edatın kendisini göstermediği için kullanılmaz.
    const { meal: shownMeal, highlight } = mealWithHighlight(row, lang);
    const mealHighlight = row.w_lemma === row.id ? highlight : null;
    const meal = shownMeal ?? '';

    perLemma.set(row.id, (perLemma.get(row.id) ?? 0) + 1);
    seenAnswers.add(answerKey);
    answersByLemma.set(row.id, seenAnswers);
    usedVerses.add(row.verse_key);

    const senseList: { meaning: string; verseKey: string }[] = [];
    const seenSenseKeys = new Set<string>();
    for (const sense of sensesByLemma.get(row.id) ?? []) {
      const key = senseKey(sense.meaning);
      if (seenSenseKeys.has(key)) continue;
      seenSenseKeys.add(key);
      senseList.push(sense);
      if (senseList.length >= 5) break;
    }

    questions.push({
      lemma: {
        id: row.id,
        rank: row.rank,
        arabic: row.arabic,
        translit: row.translit,
        root: row.root,
        category: row.category,
        pos_tr: row.pos_tr,
        pos_en: row.pos_en,
        occurrences: row.occurrences,
        coverage_pct: row.coverage_pct,
        meaning_tr: row.meaning_tr,
        meaning_en: row.meaning_en,
        is_function: row.is_function,
      },
      verseKey: row.verse_key,
      surah: row.w_surah,
      ayah: row.w_ayah,
      text: row.text_uthmani,
      meal,
      mealHighlight,
      position: blankAt ?? row.position,
      surface: split.word,
      answer: correct.label,
      options: pick([correct.label, ...distractors.map((group) => group.label)], distractors.length + 1),
      senses: senseList,
      mastered: row.mastered === 1,
    });
  }

  return questions;
}

export interface FunctionProgress {
  total: number;
  mastered: number;
  coverage: number;
}

export async function getFunctionProgress(db: SQLiteDatabase): Promise<FunctionProgress> {
  const row = await db.getFirstAsync<{ total: number; mastered: number; learned: number; all_coverage: number }>(
    `SELECT
       (SELECT COUNT(*) FROM lemmas WHERE is_function = 1) AS total,
       (SELECT COUNT(*) FROM user_function uf JOIN lemmas l ON l.id = uf.lemma_id
         WHERE l.is_function = 1 AND uf.mastered = 1) AS mastered,
       COALESCE((SELECT SUM(l.coverage_pct) FROM lemmas l JOIN user_function uf ON uf.lemma_id = l.id
                  WHERE l.is_function = 1 AND uf.mastered = 1), 0) AS learned,
       COALESCE((SELECT SUM(coverage_pct) FROM lemmas WHERE is_function = 1), 0) AS all_coverage`,
  );
  const total = row?.total ?? 0;
  const all = row?.all_coverage ?? 0;
  return {
    total,
    mastered: row?.mastered ?? 0,
    coverage: all > 0 ? (100 * (row?.learned ?? 0)) / all : 0,
  };
}

/** Tur sırasında cevabı kaydeder; "öğrendim" işareti ayrıca konur. */
export async function recordFunctionAnswer(
  db: SQLiteDatabase,
  lemmaId: string,
  correct: boolean,
  now: Date = new Date(),
): Promise<void> {
  await db.runAsync(
    `INSERT INTO user_function(lemma_id, correct, seen, mastered, last_seen)
     VALUES(?, ?, 1, 0, ?)
     ON CONFLICT(lemma_id) DO UPDATE SET
       correct = user_function.correct + ?,
       seen = user_function.seen + 1,
       last_seen = excluded.last_seen`,
    lemmaId,
    correct ? 1 : 0,
    now.toISOString(),
    correct ? 1 : 0,
  );
}

export async function markFunctionLearned(
  db: SQLiteDatabase,
  lemmaId: string,
  now: Date = new Date(),
): Promise<void> {
  await db.runAsync(
    `INSERT INTO user_function(lemma_id, correct, seen, mastered, last_seen)
     VALUES(?, 1, 1, 1, ?)
     ON CONFLICT(lemma_id) DO UPDATE SET mastered = 1, last_seen = excluded.last_seen`,
    lemmaId,
    now.toISOString(),
  );
}

/** Öğrenilen edat/zamirler; "Öğrendim" listesiyle aynı biçimde (en son önce). */
export async function getMasteredFunctions(db: SQLiteDatabase): Promise<LearnedRow[]> {
  return db.getAllAsync<LearnedRow>(
    `SELECT uf.lemma_id, COALESCE(uf.last_seen, '') AS learned_at,
            l.arabic, l.translit, l.root, l.category, l.occurrences, l.coverage_pct,
            l.meaning_tr, l.meaning_en
       FROM user_function uf
       JOIN lemmas l ON l.id = uf.lemma_id
      WHERE uf.mastered = 1 AND l.is_function = 1
      ORDER BY uf.last_seen DESC, l.rank ASC`,
  );
}

export async function unmarkFunctionLearned(db: SQLiteDatabase, lemmaId: string): Promise<void> {
  await db.runAsync('UPDATE user_function SET mastered = 0 WHERE lemma_id = ?', lemmaId);
}

export async function isFunctionMastered(db: SQLiteDatabase, lemmaId: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ mastered: number }>(
    'SELECT mastered FROM user_function WHERE lemma_id = ?',
    lemmaId,
  );
  return row?.mastered === 1;
}

// ---------------------------------------------------------------- sürüm

export async function getContentVersion(db: SQLiteDatabase): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key = 'content_version'");
  return row?.value ?? null;
}

export async function getContentCounts(db: SQLiteDatabase): Promise<{ lemmas: number; roots: number; verses: number }> {
  const row = await db.getFirstAsync<{ lemmas: number; roots: number; verses: number }>(
    `SELECT (SELECT COUNT(*) FROM lemmas) AS lemmas,
            (SELECT COUNT(*) FROM roots) AS roots,
            (SELECT COUNT(*) FROM verses) AS verses`,
  );
  return row ?? { lemmas: 0, roots: 0, verses: 0 };
}
