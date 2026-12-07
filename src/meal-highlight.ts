import type { Lang } from './i18n';

/** Meal içinde kalın gösterilecek aralık (JavaScript karakter konumları). */
export type MealSpan = { start: number; end: number };

/** Meal vurgusu taşıyan kelime satırı (`words.hl_tr` / `words.hl_en`). */
export type MealSource = {
  meal_tr: string | null;
  meal_en: string | null;
  hl_tr?: string | null;
  hl_en?: string | null;
};

/**
 * `words.hl_*` değerini ("başlangıç,bitiş") okur. Değer, kelimenin mealdeki
 * karşılığının yeridir; içerik hattında (`pipeline/04d_meal_highlight.py`)
 * kelime-kelime karşılıklar, lemma anlamları ve tüm Kur'an'daki eşleşmelerle
 * önceden hesaplanır.
 */
export function parseMealSpan(value: string | null | undefined, meal: string | null | undefined): MealSpan | null {
  if (!value || !meal) return null;
  const [start, end] = value.split(',').map(Number);
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
  if (start < 0 || end <= start || end > meal.length) return null;
  return { start, end };
}

/**
 * Arayüz diline göre gösterilecek meali ve içindeki vurguyu seçer. O dilde
 * meal yoksa diğer dile düşer; vurgu her zaman gösterilen mealin kendisine aittir.
 */
export function mealWithHighlight(row: MealSource, lang: Lang): { meal: string | null; highlight: MealSpan | null } {
  const order: Lang[] = lang === 'tr' ? ['tr', 'en'] : ['en', 'tr'];
  for (const which of order) {
    const meal = which === 'tr' ? row.meal_tr : row.meal_en;
    if (meal && meal.trim()) {
      return { meal, highlight: parseMealSpan(which === 'tr' ? row.hl_tr : row.hl_en, meal) };
    }
  }
  return { meal: null, highlight: null };
}
