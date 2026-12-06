/**
 * Edat ve zamirlerin "aileleri": bir zamirin erkek/dişil, tekil/ikil/çoğul
 * biçimleri; harf-i cerlerin ve inne ailesinin zamirle birleşmiş hâlleri;
 * diğer edatların kardeşleri. Edat turunda cevaptan sonra ve öğrenilen edat
 * listesinde gösterilir.
 *
 * Biçimler elle yazılmıştır (Kur'an'da geçen standart harekeli yazım).
 * Lemma kimlikleri içerik veritabanındaki `lemmas.id` değerleridir.
 */

type Text2 = { tr: string; en: string };

export type FamilyRow = {
  /** Ayrı/temel biçim */
  ar: string;
  /** Bitişik zamir ya da birleşik biçim (varsa) */
  attached?: string;
  label: Text2;
  /** Bu satırın karşılık geldiği lemma(lar); o satır vurgulanır. */
  lemmaIds?: string[];
};

export type FamilyGroup = { title?: Text2; rows: FamilyRow[] };

export type Family = {
  id: string;
  title: Text2;
  note?: Text2;
  /** Sütun başlıkları: [ayrı biçim, bitişik/birleşik biçim] */
  columns?: [Text2, Text2];
  groups: FamilyGroup[];
};

// ---------------------------------------------------------------- lemma kimlikleri

const ID = {
  huwa: 'wn_17eaae9d',
  hiya: 'wn_75615a0d',
  huma: 'wn_6c3f9f97',
  hum: 'wn_987bc509',
  hunna: 'wn_fa7de923',
  anta: 'wn_01b43788',
  antum: 'wn_30a3ed64',
  ana: 'wn_ae2b86bd',
  nahnu: 'wn_3b1e8e92',
  iyya: 'wn_6e0e0102',
  dhalika: 'wn_92ab5be2',
  huna: 'wn_1c160615',
  alladhi: 'wn_f23becd8',
  maRel: 'wn_9a9272c2',
  man: 'wn_09cc1a4a',
  maNeg: 'wp_5b3e2ac4',
  la: 'wp_7c539d8f',
  lan: 'wp_d0c7488e',
  a: 'wn_5e8f8ff4',
  hal: 'wp_b314d79c',
  madha: 'wn_5bf24dbd',
  anna2: 'wn_de352578',
  mata: 'wn_18ed14cd',
  in: 'wp_87b6990c',
  law: 'wp_ea356fa1',
  lawla: 'wp_75561bb6',
  inna: 'wp_b12105ce',
  anna: 'wp_7c3ec1af',
  kaanna: 'wp_de436714',
  lakinna: 'wp_283da847',
  layta: 'wp_c77e6e39',
  laalla: 'wp_7e43b752',
  an: 'wp_10d71f6c',
  kay: 'wp_37c98fb6',
  naam: 'wp_f627d5c5',
  bala: 'wp_df3384ce',
  kalla: 'wp_56618f49',
  idhan: 'wp_1c7f219d',
  ya: 'wp_a83c79b1',
  sawfa: 'wp_919337f2',
  qad: 'wp_3080192b',
  ala: 'wp_1b2ee54c',
  illa: 'wp_28fe52fc',
  imma: 'wp_da469b5f',
  bal: 'wp_9e0e363f',
  wa: 'wp_76b1ab38',
  fa: 'wp_9e5df3a7',
  thumma: 'wp_eaf8b726',
  aw: 'wp_08440823',
  am: 'wp_7d996b31',
  hatta: 'wp_3a3ed653',
  li: 'wp_3f4796b5',
  min: 'wp_ad950693',
  bi: 'wp_a0e75129',
  fi: 'wp_281d759c',
  ala_prep: 'wp_91252c85',
  ila: 'wp_0528da8b',
  an_prep: 'wp_614fc402',
  ka: 'wp_2fda84d8',
  ta: 'wp_bbdcfcc1',
} as const;

// ---------------------------------------------------------------- zamir satırları

/** Zamir kişileri: [etiket, bitişik ek] — tablo satırlarının ortak sırası. */
const PERSONS: { key: string; label: Text2; group: 3 | 2 | 1 }[] = [
  { key: '3ms', label: { tr: 'o · erkek tekil', en: 'he · masc. sing.' }, group: 3 },
  { key: '3fs', label: { tr: 'o · dişil tekil', en: 'she · fem. sing.' }, group: 3 },
  { key: '3d', label: { tr: 'o ikisi · ikil', en: 'they two · dual' }, group: 3 },
  { key: '3mp', label: { tr: 'onlar · erkek çoğul', en: 'they · masc. pl.' }, group: 3 },
  { key: '3fp', label: { tr: 'onlar · dişil çoğul', en: 'they · fem. pl.' }, group: 3 },
  { key: '2ms', label: { tr: 'sen · erkek', en: 'you · masc. sing.' }, group: 2 },
  { key: '2fs', label: { tr: 'sen · dişil', en: 'you · fem. sing.' }, group: 2 },
  { key: '2d', label: { tr: 'siz ikiniz · ikil', en: 'you two · dual' }, group: 2 },
  { key: '2mp', label: { tr: 'siz · erkek çoğul', en: 'you · masc. pl.' }, group: 2 },
  { key: '2fp', label: { tr: 'siz · dişil çoğul', en: 'you · fem. pl.' }, group: 2 },
  { key: '1s', label: { tr: 'ben · erkek/dişil', en: 'I · masc./fem.' }, group: 1 },
  { key: '1p', label: { tr: 'biz · ikil/çoğul', en: 'we · dual/pl.' }, group: 1 },
];

const PERSON_GROUP_TITLE: Record<3 | 2 | 1, Text2> = {
  3: { tr: '3. şahıs (o, onlar)', en: '3rd person' },
  2: { tr: '2. şahıs (sen, siz)', en: '2nd person' },
  1: { tr: '1. şahıs (ben, biz)', en: '1st person' },
};

/** Bir kişi → biçim tablosundan gruplu satırlar üretir. */
function personGroups(
  forms: Record<string, { ar: string; attached?: string; lemmaIds?: string[] }>,
  only?: (3 | 2 | 1)[],
): FamilyGroup[] {
  return ([3, 2, 1] as const)
    .filter((g) => !only || only.includes(g))
    .map((g) => ({
      title: PERSON_GROUP_TITLE[g],
      rows: PERSONS.filter((p) => p.group === g && forms[p.key]).map((p) => ({
        ...forms[p.key],
        label: p.label,
      })),
    }));
}

const PERSONAL: Family = {
  id: 'personal',
  title: { tr: 'Şahıs zamirleri', en: 'Personal pronouns' },
  note: {
    tr: 'Solda ayrı yazılan hâli, sağda kelimeye bitişen hâli (لِ "için, -e" ile örnek: لَهُمْ = onlara, onlar için). Kur\'an\'daki zamirlerin çoğu bitişik gelir.',
    en: 'Left: the separate form; right: the attached form (shown with لِ "for, to": لَهُمْ = to them). Most pronouns in the Qur\'an are attached.',
  },
  columns: [
    { tr: 'Ayrı', en: 'Separate' },
    { tr: 'Bitişik', en: 'Attached' },
  ],
  groups: personGroups({
    '3ms': { ar: 'هُوَ', attached: 'لَهُ', lemmaIds: [ID.huwa] },
    '3fs': { ar: 'هِيَ', attached: 'لَهَا', lemmaIds: [ID.hiya] },
    '3d': { ar: 'هُمَا', attached: 'لَهُمَا', lemmaIds: [ID.huma] },
    '3mp': { ar: 'هُمْ', attached: 'لَهُمْ', lemmaIds: [ID.hum] },
    '3fp': { ar: 'هُنَّ', attached: 'لَهُنَّ', lemmaIds: [ID.hunna] },
    '2ms': { ar: 'أَنْتَ', attached: 'لَكَ', lemmaIds: [ID.anta] },
    '2fs': { ar: 'أَنْتِ', attached: 'لَكِ' },
    '2d': { ar: 'أَنْتُمَا', attached: 'لَكُمَا' },
    '2mp': { ar: 'أَنْتُمْ', attached: 'لَكُمْ', lemmaIds: [ID.antum] },
    '2fp': { ar: 'أَنْتُنَّ', attached: 'لَكُنَّ' },
    '1s': { ar: 'أَنَا', attached: 'لِي', lemmaIds: [ID.ana] },
    '1p': { ar: 'نَحْنُ', attached: 'لَنَا', lemmaIds: [ID.nahnu] },
  }),
};

const IYYA: Family = {
  id: 'iyya',
  title: { tr: 'إِيَّا ile vurgulu zamir', en: 'Emphatic pronoun with إِيَّا' },
  note: {
    tr: 'Fiilden önce gelip "yalnız ..." anlamı verir: إِيَّاكَ نَعْبُدُ = yalnız sana kulluk ederiz.',
    en: 'Placed before the verb for "only ...": إِيَّاكَ نَعْبُدُ = You alone we worship.',
  },
  groups: personGroups({
    '3ms': { ar: 'إِيَّاهُ' },
    '3fs': { ar: 'إِيَّاهَا' },
    '3mp': { ar: 'إِيَّاهُمْ' },
    '2ms': { ar: 'إِيَّاكَ' },
    '2mp': { ar: 'إِيَّاكُمْ' },
    '1s': { ar: 'إِيَّايَ' },
  }).map((group) => ({
    ...group,
    rows: group.rows.map((row) => ({ ...row, lemmaIds: [ID.iyya] })),
  })),
};

const DEMONSTRATIVE: Family = {
  id: 'demonstrative',
  title: { tr: 'İşaret zamirleri', en: 'Demonstratives' },
  note: {
    tr: 'Yakını gösteren "bu" ile uzağı gösteren "o, şu" ayrı kelimelerdir; işaret edilenin cinsine ve sayısına uyarlar.',
    en: '"This" (near) and "that" (far) are different words; they agree with gender and number.',
  },
  groups: [
    {
      title: { tr: 'Yakın: bu', en: 'Near: this' },
      rows: [
        { ar: 'هٰذَا', label: { tr: 'bu · erkek tekil', en: 'this · masc. sing.' } },
        { ar: 'هٰذِهِ', label: { tr: 'bu · dişil tekil', en: 'this · fem. sing.' } },
        { ar: 'هٰذَانِ', label: { tr: 'bu ikisi · erkek ikil', en: 'these two · masc.' } },
        { ar: 'هَاتَانِ', label: { tr: 'bu ikisi · dişil ikil', en: 'these two · fem.' } },
        { ar: 'هٰٓؤُلَاءِ', label: { tr: 'bunlar · çoğul (erkek/dişil)', en: 'these · plural' } },
        { ar: 'هُنَا', label: { tr: 'burada · yer', en: 'here · place' }, lemmaIds: [ID.huna] },
      ],
    },
    {
      title: { tr: 'Uzak: o, şu', en: 'Far: that' },
      rows: [
        { ar: 'ذٰلِكَ', label: { tr: 'o, şu · erkek tekil', en: 'that · masc. sing.' }, lemmaIds: [ID.dhalika] },
        { ar: 'تِلْكَ', label: { tr: 'o, şu · dişil tekil', en: 'that · fem. sing.' } },
        { ar: 'ذَانِكَ', label: { tr: 'o ikisi · erkek ikil', en: 'those two · masc.' } },
        { ar: 'أُولٰٓئِكَ', label: { tr: 'onlar · çoğul (erkek/dişil)', en: 'those · plural' } },
        { ar: 'هُنَالِكَ', label: { tr: 'orada · yer', en: 'there · place' } },
      ],
    },
  ],
};

const RELATIVE: Family = {
  id: 'relative',
  title: { tr: 'İlgi zamirleri', en: 'Relative pronouns' },
  note: {
    tr: '"... olan, ... ki" anlamı verir; bahsedilen kişinin cinsine ve sayısına uyar. مَنْ akıllılar, مَا şeyler için kullanılır.',
    en: '"who, which, that"; agrees with gender and number. مَنْ is used for people, مَا for things.',
  },
  groups: [
    {
      rows: [
        { ar: 'الَّذِي', label: { tr: 'o ki · erkek tekil', en: 'who · masc. sing.' }, lemmaIds: [ID.alladhi] },
        { ar: 'الَّتِي', label: { tr: 'o ki · dişil tekil', en: 'who · fem. sing.' } },
        { ar: 'اللَّذَانِ', label: { tr: 'o ikisi ki · erkek ikil', en: 'the two who · masc.' } },
        { ar: 'الَّذِينَ', label: { tr: 'onlar ki · erkek çoğul', en: 'those who · masc. pl.' } },
        { ar: 'اللَّاتِي', label: { tr: 'onlar ki · dişil çoğul', en: 'those who · fem. pl.' } },
        { ar: 'مَنْ', label: { tr: 'kim ki · kişiler için', en: 'whoever · people' }, lemmaIds: [ID.man] },
        { ar: 'مَا', label: { tr: 'şey ki · şeyler için', en: 'what · things' }, lemmaIds: [ID.maRel] },
      ],
    },
  ],
};

// ---------------------------------------------------------------- zamirle birleşen edatlar

/** Bir edatın 12 kişiyle birleşmiş biçimleri (PERSONS sırasıyla). */
function withPronouns(id: string, title: Text2, note: Text2, forms: string[], lemmaId: string): Family {
  const table: Record<string, { ar: string; lemmaIds?: string[] }> = {};
  PERSONS.forEach((p, i) => {
    if (forms[i]) table[p.key] = { ar: forms[i], lemmaIds: [lemmaId] };
  });
  return { id, title, note, groups: personGroups(table) };
}

const PREP_NOTE: Text2 = {
  tr: 'Harf-i cerler zamirle birleşince tek kelime olur; ayette çoğu zaman bu hâliyle görürsün.',
  en: 'Prepositions merge with pronouns into one word; this is how they usually appear.',
};

const PREP_TABLES: Family[] = [
  withPronouns('with-li', { tr: 'لِ zamirle: ona, onun için', en: 'لِ with pronouns: to/for' }, PREP_NOTE,
    ['لَهُ', 'لَهَا', 'لَهُمَا', 'لَهُمْ', 'لَهُنَّ', 'لَكَ', 'لَكِ', 'لَكُمَا', 'لَكُمْ', 'لَكُنَّ', 'لِي', 'لَنَا'], ID.li),
  withPronouns('with-bi', { tr: 'بِ zamirle: onunla, ona', en: 'بِ with pronouns: with/in' }, PREP_NOTE,
    ['بِهِ', 'بِهَا', 'بِهِمَا', 'بِهِمْ', 'بِهِنَّ', 'بِكَ', 'بِكِ', 'بِكُمَا', 'بِكُمْ', 'بِكُنَّ', 'بِي', 'بِنَا'], ID.bi),
  withPronouns('with-fi', { tr: 'فِي zamirle: onda, onun içinde', en: 'فِي with pronouns: in' }, PREP_NOTE,
    ['فِيهِ', 'فِيهَا', 'فِيهِمَا', 'فِيهِمْ', 'فِيهِنَّ', 'فِيكَ', 'فِيكِ', 'فِيكُمَا', 'فِيكُمْ', 'فِيكُنَّ', 'فِيَّ', 'فِينَا'], ID.fi),
  withPronouns('with-min', { tr: 'مِنْ zamirle: ondan', en: 'مِنْ with pronouns: from' }, PREP_NOTE,
    ['مِنْهُ', 'مِنْهَا', 'مِنْهُمَا', 'مِنْهُمْ', 'مِنْهُنَّ', 'مِنْكَ', 'مِنْكِ', 'مِنْكُمَا', 'مِنْكُمْ', 'مِنْكُنَّ', 'مِنِّي', 'مِنَّا'], ID.min),
  withPronouns('with-an', { tr: 'عَنْ zamirle: ondan, onun hakkında', en: 'عَنْ with pronouns: from/about' }, PREP_NOTE,
    ['عَنْهُ', 'عَنْهَا', 'عَنْهُمَا', 'عَنْهُمْ', 'عَنْهُنَّ', 'عَنْكَ', 'عَنْكِ', 'عَنْكُمَا', 'عَنْكُمْ', 'عَنْكُنَّ', 'عَنِّي', 'عَنَّا'], ID.an_prep),
  withPronouns('with-ala', { tr: 'عَلَى zamirle: onun üzerine, ona', en: 'عَلَى with pronouns: on/upon' }, PREP_NOTE,
    ['عَلَيْهِ', 'عَلَيْهَا', 'عَلَيْهِمَا', 'عَلَيْهِمْ', 'عَلَيْهِنَّ', 'عَلَيْكَ', 'عَلَيْكِ', 'عَلَيْكُمَا', 'عَلَيْكُمْ', 'عَلَيْكُنَّ', 'عَلَيَّ', 'عَلَيْنَا'], ID.ala_prep),
  withPronouns('with-ila', { tr: 'إِلَى zamirle: ona doğru', en: 'إِلَى with pronouns: to/toward' }, PREP_NOTE,
    ['إِلَيْهِ', 'إِلَيْهَا', 'إِلَيْهِمَا', 'إِلَيْهِمْ', 'إِلَيْهِنَّ', 'إِلَيْكَ', 'إِلَيْكِ', 'إِلَيْكُمَا', 'إِلَيْكُمْ', 'إِلَيْكُنَّ', 'إِلَيَّ', 'إِلَيْنَا'], ID.ila),
];

const INNA_NOTE: Text2 = {
  tr: 'İnne ve kardeşleri zamirle birleşince zamir onların "ismi" olur: إِنَّهُ = şüphesiz o.',
  en: 'With a pronoun, the pronoun becomes their subject: إِنَّهُ = indeed he.',
};

const INNA_TABLES: Family[] = [
  withPronouns('with-inna', { tr: 'إِنَّ zamirle: şüphesiz o ...', en: 'إِنَّ with pronouns: indeed he ...' }, INNA_NOTE,
    ['إِنَّهُ', 'إِنَّهَا', 'إِنَّهُمَا', 'إِنَّهُمْ', 'إِنَّهُنَّ', 'إِنَّكَ', 'إِنَّكِ', 'إِنَّكُمَا', 'إِنَّكُمْ', 'إِنَّكُنَّ', 'إِنِّي', 'إِنَّا'], ID.inna),
  withPronouns('with-anna', { tr: 'أَنَّ zamirle: onun ... olduğu', en: 'أَنَّ with pronouns: that he ...' }, INNA_NOTE,
    ['أَنَّهُ', 'أَنَّهَا', 'أَنَّهُمَا', 'أَنَّهُمْ', 'أَنَّهُنَّ', 'أَنَّكَ', 'أَنَّكِ', 'أَنَّكُمَا', 'أَنَّكُمْ', 'أَنَّكُنَّ', 'أَنِّي', 'أَنَّا'], ID.anna),
  withPronouns('with-lakinna', { tr: 'لٰكِنَّ zamirle: fakat o ...', en: 'لٰكِنَّ with pronouns: but he ...' }, INNA_NOTE,
    ['لٰكِنَّهُ', 'لٰكِنَّهَا', '', 'لٰكِنَّهُمْ', '', 'لٰكِنَّكَ', '', '', 'لٰكِنَّكُمْ', '', 'لٰكِنِّي', 'لٰكِنَّا'], ID.lakinna),
  withPronouns('with-laalla', { tr: 'لَعَلَّ zamirle: umulur ki o ...', en: 'لَعَلَّ with pronouns: perhaps he ...' }, INNA_NOTE,
    ['لَعَلَّهُ', '', '', 'لَعَلَّهُمْ', '', 'لَعَلَّكَ', '', '', 'لَعَلَّكُمْ', '', 'لَعَلِّي', ''], ID.laalla),
];

// ---------------------------------------------------------------- edat aileleri

const list = (id: string, title: Text2, note: Text2 | undefined, rows: FamilyRow[]): Family => ({
  id,
  title,
  note,
  groups: [{ rows }],
});

const row = (ar: string, tr: string, en: string, ...lemmaIds: string[]): FamilyRow => ({
  ar,
  label: { tr, en },
  lemmaIds,
});

const PREPOSITIONS = list(
  'prepositions',
  { tr: 'Harf-i cerler', en: 'Prepositions' },
  { tr: 'Önündeki ismi cer (esre) hâline getirir.', en: 'They put the following noun in the genitive.' },
  [
    row('مِنْ', '-den, -dan', 'from', ID.min),
    row('إِلَى', '-e doğru', 'to, toward', ID.ila),
    row('عَنْ', '-den; hakkında', 'from; about', ID.an_prep),
    row('عَلَى', 'üzerine; aleyhine', 'on; against', ID.ala_prep),
    row('فِي', 'içinde, -de', 'in', ID.fi),
    row('بِـ', 'ile; -de; -e', 'with; by; in', ID.bi),
    row('لِـ', 'için; -e; -in', 'for; to', ID.li),
    row('كَـ', 'gibi', 'like', ID.ka),
    row('حَتَّى', '-e kadar', 'until', ID.hatta),
    row('تَـ / وَ', 'yemin: andolsun', 'oath: by', ID.ta),
  ],
);

const INNA_SISTERS = list(
  'inna',
  { tr: 'İnne ve kardeşleri', en: 'Inna and her sisters' },
  { tr: 'İsim cümlesinin başına gelir; öznesini üstün (nasb) yapar.', en: 'They open a nominal sentence and put its subject in the accusative.' },
  [
    row('إِنَّ', 'şüphesiz, muhakkak', 'indeed', ID.inna),
    row('أَنَّ', 'ki; -dığı', 'that', ID.anna),
    row('كَأَنَّ', 'sanki', 'as if', ID.kaanna),
    row('لٰكِنَّ', 'fakat, ama', 'but', ID.lakinna),
    row('لَيْتَ', 'keşke', 'if only', ID.layta),
    row('لَعَلَّ', 'umulur ki, belki', 'perhaps, so that', ID.laalla),
  ],
);

const NEGATION = list(
  'negation',
  { tr: 'Olumsuzluk edatları', en: 'Negation' },
  { tr: 'Hangi zamanı olumsuz yaptıkları farklıdır.', en: 'Each negates a different tense.' },
  [
    row('لَا', 'değil; -me (yasak)', 'not; do not', ID.la),
    row('مَا', 'değil (geçmiş/şimdi)', 'not', ID.maNeg),
    row('لَمْ', '-medi (geçmiş)', 'did not'),
    row('لَنْ', 'asla -meyecek (gelecek)', 'will never', ID.lan),
    row('لَيْسَ', 'değildir', 'is not'),
    row('إِنْ', 'değil (nadir)', 'not (rare)', ID.in),
  ],
);

const QUESTION = list(
  'question',
  { tr: 'Soru kelimeleri', en: 'Question words' },
  undefined,
  [
    row('أَ', 'mı? (soru eki)', 'yes/no question', ID.a),
    row('هَلْ', 'mı? (soru)', 'yes/no question', ID.hal),
    row('مَا / مَاذَا', 'ne?', 'what?', ID.madha),
    row('مَنْ', 'kim?', 'who?'),
    row('أَيْنَ', 'nerede?', 'where?'),
    row('مَتَى', 'ne zaman?', 'when?', ID.mata),
    row('كَيْفَ', 'nasıl?', 'how?'),
    row('أَنَّى', 'nasıl? nereden?', 'how? from where?', ID.anna2),
    row('كَمْ', 'kaç? ne kadar?', 'how many?'),
    row('لِمَ', 'niçin?', 'why?'),
  ],
);

const CONDITION = list(
  'condition',
  { tr: 'Şart edatları', en: 'Conditionals' },
  undefined,
  [
    row('إِنْ', 'eğer', 'if', ID.in),
    row('إِذَا', '-dığı zaman', 'when'),
    row('لَوْ', '-seydi (gerçekleşmemiş)', 'if (unreal)', ID.law),
    row('لَوْلَا', 'olmasaydı', 'were it not for', ID.lawla),
    row('مَنْ', 'kim ... -se', 'whoever', ID.man),
    row('مَا', 'ne ... -se', 'whatever'),
  ],
);

const CONJUNCTION = list(
  'conjunction',
  { tr: 'Bağlaçlar (atıf harfleri)', en: 'Conjunctions' },
  undefined,
  [
    row('وَ', 've', 'and', ID.wa),
    row('فَـ', 've hemen; -ince, bu yüzden', 'and then; so', ID.fa),
    row('ثُمَّ', 'sonra (aradan zaman geçerek)', 'then, later', ID.thumma),
    row('أَوْ', 'veya', 'or', ID.aw),
    row('أَمْ', 'yoksa (soruda)', 'or (in questions)', ID.am),
    row('بَلْ', 'bilakis, hayır ...', 'rather', ID.bal),
    row('حَتَّى', 'hatta; -e kadar', 'even; until', ID.hatta),
  ],
);

const INFINITIVE = list(
  'infinitive',
  { tr: 'Masdar harfleri', en: 'Infinitive particles' },
  { tr: 'Arkasındaki fiili "-mek, -dığı" anlamında isme çevirir.', en: 'They turn the following verb into a noun ("to ...", "that ...").' },
  [
    row('أَنْ', '-mek, -mesi', 'to (do)', ID.an),
    row('أَنَّ', '-dığı, ki', 'that', ID.anna),
    row('كَيْ', '-mek için', 'so that', ID.kay),
    row('لِـ', '-mek için (fiille)', 'in order to', ID.li),
  ],
);

const ANSWER = list(
  'answer',
  { tr: 'Cevap edatları', en: 'Answer particles' },
  undefined,
  [
    row('نَعَمْ', 'evet', 'yes', ID.naam),
    row('بَلَى', 'hayır, öyle değil (olumsuz soruya "evet")', 'yes indeed (to a negative question)', ID.bala),
    row('كَلَّا', 'hayır, asla', 'no, never', ID.kalla),
    row('إِذًا', 'o hâlde, o takdirde', 'then, in that case', ID.idhan),
  ],
);

const CALL_FUTURE = list(
  'call',
  { tr: 'Nida, uyarı ve zaman edatları', en: 'Vocative, alert and tense particles' },
  undefined,
  [
    row('يَا', 'ey (seslenme)', 'O (vocative)', ID.ya),
    row('أَيُّهَا / أَيَّتُهَا', 'ey ... (erkek / dişil)', 'O ... (masc. / fem.)'),
    row('أَلَا', 'dikkat edin, iyi bilin ki', 'surely, behold', ID.ala),
    row('سَـ', 'yakında -ecek', 'will (soon)'),
    row('سَوْفَ', 'ileride -ecek', 'will (later)', ID.sawfa),
    row('قَدْ', 'muhakkak (geçmişle); bazen (geniş zamanla)', 'indeed; sometimes', ID.qad),
  ],
);

const RESTRICTION = list(
  'restriction',
  { tr: 'İstisna ve sınırlama', en: 'Exception and restriction' },
  undefined,
  [
    row('إِلَّا', '-den başka; ancak', 'except; only', ID.illa),
    row('إِنَّمَا', 'ancak, sadece', 'only'),
    row('غَيْرُ', 'başka, -siz', 'other than'),
    row('إِمَّا ... وَإِمَّا', 'ya ... ya da', 'either ... or', ID.imma),
    row('أَمَّا ... فَـ', '... gelince', 'as for ...'),
  ],
);

// ---------------------------------------------------------------- lemma → aileler

const ALL: Family[] = [
  PERSONAL,
  IYYA,
  DEMONSTRATIVE,
  RELATIVE,
  ...PREP_TABLES,
  ...INNA_TABLES,
  PREPOSITIONS,
  INNA_SISTERS,
  CONDITION,
  NEGATION,
  QUESTION,
  CONJUNCTION,
  INFINITIVE,
  ANSWER,
  CALL_FUTURE,
  RESTRICTION,
];

/** Ailede bu lemmanın satırı var mı? */
function contains(family: Family, lemmaId: string): boolean {
  return family.groups.some((g) => g.rows.some((r) => r.lemmaIds?.includes(lemmaId)));
}

/**
 * Bir edat/zamirin aileleri: önce kendi biçim tablosu (zamirle birleşme),
 * sonra kardeşleri. En fazla iki aile döner.
 */
export function familiesFor(lemmaId: string): Family[] {
  return ALL.filter((family) => contains(family, lemmaId)).slice(0, 2);
}

/** Satır bu lemmaya mı ait? (vurgulamak için) */
export function rowMatches(row: FamilyRow, lemmaId: string): boolean {
  return !!row.lemmaIds?.includes(lemmaId);
}

/** Geliştirme denetimi için tüm lemma kimlikleri. */
export const FAMILY_LEMMA_IDS: string[] = Object.values(ID);
