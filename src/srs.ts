import { createEmptyCard, fsrs, Rating, State } from 'ts-fsrs';
import type { Card, Grade } from 'ts-fsrs';
import type { Lang } from './i18n';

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

/** Dört puanın vereceği aralıkları önizler (buton etiketleri için). */
export function previewIntervals(card: StoredCard, now: Date, lang: Lang): Record<number, string> {
  const out: Record<number, string> = {};
  for (const rating of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]) {
    try {
      const res = scheduler.next(toFsrs(card), now, rating);
      out[rating] = formatInterval(res.card.due, now, lang);
    } catch {
      out[rating] = '—';
    }
  }
  return out;
}

export function formatInterval(due: Date, now: Date, lang: Lang): string {
  const minutes = Math.round((due.getTime() - now.getTime()) / 60000);
  if (minutes <= 1) return lang === 'tr' ? '1 dk' : '1 min';
  if (minutes < 60) return lang === 'tr' ? `${minutes} dk` : `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return lang === 'tr' ? `${hours} sa` : `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 31) return lang === 'tr' ? `${days} gün` : `${days} d`;
  const months = Math.round(days / 30);
  if (months < 12) return lang === 'tr' ? `${months} ay` : `${months} mo`;
  return lang === 'tr' ? `${(days / 365).toFixed(1)} yıl` : `${(days / 365).toFixed(1)} y`;
}

/** İki yerel gün anahtarının ardışıklığını hesaplar. */
export function computeStreak(days: string[], today: Date = new Date()): number {
  const set = new Set(days);
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!set.has(localDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(localDayKey(cursor))) return 0;
  }
  let streak = 0;
  while (set.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function isNewCard(card: StoredCard): boolean {
  return card.state === State.New;
}
