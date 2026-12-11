/**
 * Tek düğmeli günün akışı ve ilk kurulumun dili.
 *
 * Bu modül React Native'e bağımlı değildir (yalnızca tip içe aktarır); Node'un
 * test koşucusuyla doğrudan test edilir (`npm test`).
 */
import type { BonusKind, DailyQuest } from './db';
import type { Lang } from './i18n';

export type DayStep = 'review' | 'new' | 'bonus';
export type DayStepState = { step: DayStep; done: boolean };
export type NextDayStep = 'review' | 'bonus' | 'done';

type QuestCounts = Pick<DailyQuest, 'reviewTarget' | 'reviewDone' | 'newTarget' | 'newDone' | 'bonusDone'>;

/** Bugünün adımları; hedefi olmayan tekrar/yeni adımı gösterilmez. */
export function dayStepsFor(quest: QuestCounts): DayStepState[] {
  const steps: DayStepState[] = [];
  if (quest.reviewTarget > 0) steps.push({ step: 'review', done: quest.reviewDone >= quest.reviewTarget });
  if (quest.newTarget > 0) steps.push({ step: 'new', done: quest.newDone >= quest.newTarget });
  steps.push({ step: 'bonus', done: quest.bonusDone });
  return steps;
}

/** Düğmenin açacağı adım. Tekrar ve yeni kelimeler aynı oturumda çalışılır. */
export function nextDayStep(quest: QuestCounts): NextDayStep {
  const coreLeft = quest.reviewDone < quest.reviewTarget || quest.newDone < quest.newTarget;
  if (coreLeft) return 'review';
  return quest.bonusDone ? 'done' : 'bonus';
}

const BONUS_ROUTE: Record<BonusKind, string> = {
  context: '/context',
  functions: '/functions',
  roots: '/roots',
};

/** Adımın açılacağı adres; günün akışından açıldığı `flow=1` ile belirtilir. */
export function dayStepHref(next: NextDayStep, bonus: BonusKind): string {
  if (next === 'review') return '/review?flow=1';
  if (next === 'done') return '/day-done';
  return `${BONUS_ROUTE[bonus]}?quest=1&flow=1`;
}

/**
 * Arayüz dili. Kayıtlı seçim her zaman geçerlidir. Yalnızca ilk kurulumda
 * cihaz dili kullanılır; dil satırı olmayan mevcut kullanıcılar (Türkçe
 * varsayılandı) Türkçe kalır.
 */
export function resolveLang(stored: string | undefined, freshInstall: boolean, locale: string | undefined): Lang {
  if (stored === 'en' || stored === 'tr') return stored;
  if (!freshInstall) return 'tr';
  if (!locale) return 'tr';
  return locale.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}
