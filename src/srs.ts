import { createEmptyCard, fsrs, Rating, State } from 'ts-fsrs';
import type { Card, Grade } from 'ts-fsrs';

export { Rating, State };
export type { Grade };

/** Uygulamada saklanan kart biçimi (SQLite user_cards satırı). */
export interface StoredCard {
  lemma_id: string;
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: number;
  last_review: string | null;
  created_at: string;
  created_day: string;
}

const scheduler = fsrs();

export function localDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createStoredCard(lemmaId: string, now: Date = new Date()): StoredCard {
  const card = createEmptyCard(now);
  return fromFsrs(lemmaId, card, now);
}

function fromFsrs(lemmaId: string, card: Card, now: Date): StoredCard {
  return {
    lemma_id: lemmaId,
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state as number,
    last_review: card.last_review ? card.last_review.toISOString() : null,
    created_at: now.toISOString(),
    created_day: localDayKey(now),
  };
}

function toFsrs(card: StoredCard): Card {
  return {
    due: new Date(card.due),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state as Card['state'],
    last_review: card.last_review ? new Date(card.last_review) : undefined,
  };
}

export interface GradeResult {
  card: StoredCard;
  due: Date;
}

/** Bir kartı puanlar; yeni durumu ve sonraki tekrar tarihini döndürür. */
export function gradeCard(card: StoredCard, rating: Grade, now: Date = new Date()): GradeResult {
  const result = scheduler.next(toFsrs(card), now, rating);
  const next = fromFsrs(card.lemma_id, result.card, now);
  next.created_at = card.created_at;
  next.created_day = card.created_day;
  return { card: next, due: result.card.due };
}

/** Bir takvim haftasında seriyi bozmadan kaçırılabilecek gün sayısı. */
export const MISSES_PER_WEEK = 2;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Haftanın Pazartesi gününün anahtarı (hafta Pazartesi başlar). */
function weekKey(date: Date): string {
  const d = startOfDay(date);
  const offset = (d.getDay() + 6) % 7; // Pazartesi = 0
  d.setDate(d.getDate() - offset);
  return localDayKey(d);
}

/**
 * Affedici gün serisi: aktif günleri sayar. Her takvim haftasında
 * MISSES_PER_WEEK güne kadar boşluk seriyi bozmaz; bugün henüz çalışılmadıysa
 * kaçırılmış sayılmaz. Tek bir hastalık/yolculuk günü seriyi sıfırlamaz.
 */
export function computeStreak(days: string[], today: Date = new Date()): number {
  const set = new Set(days);
  if (set.size === 0) return 0;
  const earliest = [...set].sort()[0];
  const cursor = startOfDay(today);
  const misses = new Map<string, number>();
  let streak = 0;
  let first = true;
  while (localDayKey(cursor) >= earliest) {
    if (set.has(localDayKey(cursor))) {
      streak += 1;
    } else if (!first) {
      const week = weekKey(cursor);
      const used = (misses.get(week) ?? 0) + 1;
      if (used > MISSES_PER_WEEK) break;
      misses.set(week, used);
    }
    first = false;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Bu takvim haftasında (Pazartesi–Pazar) çalışılan gün sayısı. */
export function weekActiveCount(days: string[], today: Date = new Date()): number {
  const week = weekKey(today);
  const set = new Set(days);
  let count = 0;
  for (const day of set) {
    const [y, m, d] = day.split('-').map(Number);
    if (weekKey(new Date(y, m - 1, d)) === week) count += 1;
  }
  return count;
}

/** Son aktif günden bu yana geçen gün sayısı; hiç aktivite yoksa null. */
export function daysSinceActive(days: string[], today: Date = new Date()): number | null {
  if (days.length === 0) return null;
  const last = [...days].sort().at(-1) as string;
  const [y, m, d] = last.split('-').map(Number);
  const diff = startOfDay(today).getTime() - new Date(y, m - 1, d).getTime();
  return Math.max(0, Math.round(diff / 86_400_000));
}

export function isNewCard(card: StoredCard): boolean {
  return card.state === State.New;
}
