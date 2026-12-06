/**
 * İçerik veritabanı güncellenirken kullanıcı ilerlemesini korur.
 *
 * `assets/db/content.db` sürümü değişince uygulama eski kopyayı silip yenisini
 * yazar. Silmeden önce kart/tekrar/ayar tabloları belleğe alınır, yeni veritabanı
 * açıldıktan sonra `restorePendingUserData` ile geri yazılır.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

/** Uygulamanın veritabanı dosyası. */
export const DB_NAME = 'ayetanla.db';
/** Uygulama "Suffa" adını taşırken kullanılan eski veritabanı dosyası. */
export const LEGACY_DB_NAME = 'suffa.db';

const CARD_COLUMNS =
  'lemma_id, due, stability, difficulty, scheduled_days, reps, lapses, learning_steps, state, last_review, created_at, created_day';

interface Backup {
  cards: Record<string, unknown>[];
  reviews: Record<string, unknown>[];
  settings: Record<string, unknown>[];
  learned: Record<string, unknown>[];
  missed: Record<string, unknown>[];
  functions: Record<string, unknown>[];
  quests: Record<string, unknown>[];
}

let pending: Backup | null = null;
/** Yedeği geri yazılınca silinecek eski veritabanı (ad değişikliği taşıması). */
let legacyToDelete: string | null = null;

const LEGACY_CHECKED_KEY = 'ayetanla-legacy-db-checked';

function legacyAlreadyChecked(): boolean {
  try {
    return globalThis.localStorage?.getItem(LEGACY_CHECKED_KEY) === '1';
  } catch {
    return false;
  }
}

function markLegacyChecked(): void {
  try {
    globalThis.localStorage?.setItem(LEGACY_CHECKED_KEY, '1');
  } catch {
    // localStorage kapalıysa denetim sonraki açılışta tekrarlanır
  }
}

/**
 * Eski adlı veritabanındaki ilerlemeyi yeni veritabanına taşımaya hazırlar.
 *
 * Eski dosyada ilerleme varsa belleğe alınır ve yeni veritabanı silinir;
 * `SQLiteProvider` yeni dosyayı içerikten kurar, `restorePendingUserData`
 * ilerlemeyi geri yazar ve ancak o zaman eski dosyayı siler. Taşıma yarıda
 * kalırsa eski dosya durduğu için sonraki açılışta baştan yapılır.
 *
 * `exists` verilmezse (web) dosya açılıp tablo sayısına bakılır; açmak boş bir
 * dosya oluşturduğundan boş çıkan dosya hemen silinir.
 */
export async function migrateLegacyDatabase(exists?: () => Promise<boolean>): Promise<boolean> {
  if (legacyAlreadyChecked()) return false;
  if (exists && !(await exists())) {
    markLegacyChecked();
    return false;
  }
  let tables = 0;
  let db: Awaited<ReturnType<typeof openDatabaseAsync>> | null = null;
  try {
    db = await openDatabaseAsync(LEGACY_DB_NAME);
    const row = await db.getFirstAsync<{ n: number }>(
      "SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'",
    );
    tables = row?.n ?? 0;
  } finally {
    if (db) {
      try {
        await db.closeAsync();
      } catch {
        // zaten kapanmış olabilir
      }
    }
  }
  if (tables === 0) {
    try {
      await deleteDatabaseAsync(LEGACY_DB_NAME);
    } catch {
      // silinemezse sonraki açılışta yeniden denenir
    }
    markLegacyChecked();
    return false;
  }
  if (!(await backupUserData(LEGACY_DB_NAME))) {
    if (!pending) {
      // Eski dosyada tablo var ama okunamadı: ilerleme kaybolmasın diye
      // yeni veritabanıyla devam etme, hata göster (sayfa yenilenince tekrar).
      throw new Error('Eski ilerleme okunamadı (database is locked).');
    }
    // Tablolar var ama ilerleme yok: eski dosyayı doğrudan sil.
    pending = null;
    try {
      await deleteDatabaseAsync(LEGACY_DB_NAME);
    } catch {
      // silinemezse sonraki açılışta yeniden denenir
    }
    markLegacyChecked();
    return false;
  }
  legacyToDelete = LEGACY_DB_NAME;
  try {
    await deleteDatabaseAsync(DB_NAME);
  } catch {
    // yeni veritabanı henüz yoksa sorun değil
  }
  return true;
}

/** Silmeden önce kullanıcı verisini belleğe alır. Hata olursa null döner. */
export async function backupUserData(databaseName: string): Promise<boolean> {
  let db: Awaited<ReturnType<typeof openDatabaseAsync>> | null = null;
  try {
    db = await openDatabaseAsync(databaseName);
    const cards = await db.getAllAsync<Record<string, unknown>>(`SELECT ${CARD_COLUMNS} FROM user_cards`);
    const reviews = await db.getAllAsync<Record<string, unknown>>(
      'SELECT lemma_id, rating, reviewed_at, day, due, state FROM reviews',
    );
    const settings = await db.getAllAsync<Record<string, unknown>>('SELECT key, value FROM settings');
    let learned: Record<string, unknown>[] = [];
    try {
      learned = await db.getAllAsync<Record<string, unknown>>('SELECT lemma_id, learned_at FROM user_learned');
    } catch {
      // bu sürümden önce öğrenilenler tablosu yoktu
      learned = [];
    }
    let missed: Record<string, unknown>[] = [];
    try {
      missed = await db.getAllAsync<Record<string, unknown>>(
        'SELECT lemma_id, missed_at, miss_count FROM user_missed',
      );
    } catch {
      // bu sürümden önce bilemediklerim tablosu yoktu
      missed = [];
    }
    let functions: Record<string, unknown>[] = [];
    try {
      functions = await db.getAllAsync<Record<string, unknown>>(
        'SELECT lemma_id, correct, seen, mastered, last_seen FROM user_function',
      );
    } catch {
      // bu sürümden önce edat/zamir ilerlemesi yoktu
      functions = [];
    }
    let quests: Record<string, unknown>[] = [];
    try {
      quests = await db.getAllAsync<Record<string, unknown>>(
        'SELECT day, review_target, new_target, bonus_done, extra_done FROM user_quests',
      );
    } catch {
      try {
        // ek görev sütunu olmayan eski şema
        quests = await db.getAllAsync<Record<string, unknown>>(
          'SELECT day, review_target, new_target, bonus_done FROM user_quests',
        );
      } catch {
        // bu sürümden önce günün görevi tablosu yoktu
        quests = [];
      }
    }
    pending = { cards, reviews, settings, learned, missed, functions, quests };
    return (
      cards.length > 0 ||
      reviews.length > 0 ||
      settings.length > 0 ||
      learned.length > 0 ||
      missed.length > 0 ||
      functions.length > 0 ||
      quests.length > 0
    );
  } catch {
    pending = null;
    return false;
  } finally {
    // Hata yolunda da bağlantıyı kapat: açık kalan bağlantı web'de içerik
    // veritabanının içe aktarılmasıyla çakışabiliyor.
    if (db) {
      try {
        await db.closeAsync();
      } catch {
        // zaten kapanmış olabilir
      }
    }
  }
}

/** Yeni içerik veritabanı açıldıktan sonra yedeği geri yazar. */
export async function restorePendingUserData(db: SQLiteDatabase): Promise<void> {
  if (!pending) return;
  const backup = pending;
  pending = null;
  try {
    for (const card of backup.cards) {
      await db.runAsync(
        `INSERT OR IGNORE INTO user_cards(${CARD_COLUMNS}) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
        card.lemma_id as string,
        card.due as string,
        card.stability as number,
        card.difficulty as number,
        card.scheduled_days as number,
        card.reps as number,
        card.lapses as number,
        card.learning_steps as number,
        card.state as number,
        (card.last_review as string | null) ?? null,
        card.created_at as string,
        card.created_day as string,
      );
    }
    for (const review of backup.reviews) {
      await db.runAsync(
        'INSERT INTO reviews(lemma_id, rating, reviewed_at, day, due, state) VALUES(?,?,?,?,?,?)',
        review.lemma_id as string,
        review.rating as number,
        review.reviewed_at as string,
        review.day as string,
        review.due as string,
        review.state as number,
      );
    }
    for (const setting of backup.settings) {
      await db.runAsync(
        'INSERT OR REPLACE INTO settings(key, value) VALUES(?, ?)',
        setting.key as string,
        setting.value as string,
      );
    }
    for (const learned of backup.learned) {
      await db.runAsync(
        'INSERT OR IGNORE INTO user_learned(lemma_id, learned_at) VALUES(?, ?)',
        learned.lemma_id as string,
        learned.learned_at as string,
      );
    }
    for (const missed of backup.missed) {
      await db.runAsync(
        'INSERT OR IGNORE INTO user_missed(lemma_id, missed_at, miss_count) VALUES(?, ?, ?)',
        missed.lemma_id as string,
        missed.missed_at as string,
        missed.miss_count as number,
      );
    }
    for (const entry of backup.functions) {
      await db.runAsync(
        `INSERT OR IGNORE INTO user_function(lemma_id, correct, seen, mastered, last_seen)
         VALUES(?, ?, ?, ?, ?)`,
        entry.lemma_id as string,
        entry.correct as number,
        entry.seen as number,
        entry.mastered as number,
        (entry.last_seen as string | null) ?? null,
      );
    }
    // Günün görevi (ör. pekiştirme turu) içerik güncellemesinde sıfırlanmasın.
    for (const quest of backup.quests ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO user_quests(day, review_target, new_target, bonus_done, extra_done)
         VALUES(?, ?, ?, ?, ?)`,
        quest.day as string,
        quest.review_target as number,
        quest.new_target as number,
        quest.bonus_done as number,
        (quest.extra_done as number | undefined) ?? 0,
      );
    }
  } catch {
    // geri yükleme başarısız olursa uygulama boş ilerlemeyle devam eder;
    // eski adlı dosya silinmez, sonraki açılışta taşıma yeniden denenir
    return;
  }
  if (legacyToDelete) {
    const legacy = legacyToDelete;
    legacyToDelete = null;
    try {
      await deleteDatabaseAsync(legacy);
      markLegacyChecked();
    } catch {
      // silinemezse sonraki açılışta taşıma baştan yapılır
    }
  }
}
