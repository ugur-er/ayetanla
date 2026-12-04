export function categoryLabel(category: string, t: (key: string) => string): string {
  switch (category) {
    case 'particle':
      return t('pos_particle');
    case 'verb':
      return t('pos_verb');
    case 'noun':
      return t('pos_noun');
    default:
      return category;
  }
}

export function revelationLabel(place: string, t: (key: string) => string): string {
  return place === 'madinah' ? t('medinan') : t('meccan');
}

export function surahTitle(surah: { name_tr: string; name_en: string }, lang: 'tr' | 'en'): string {
  return lang === 'tr' ? surah.name_tr : surah.name_en;
}
