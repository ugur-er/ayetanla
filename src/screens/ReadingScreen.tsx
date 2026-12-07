import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, EmptyState, Loading, Pill, isolateRtl } from '../components/ui';
import { useArabicFont, useArabicScript } from '../arabic-script';
import {
  addCardIfMissing,
  getKnownLemmaIds,
  getLearnedIds,
  getSurahs,
  getVerses,
  getWordsOfSurah,
  markLearned,
  unmarkLearned,
  type Settings,
  type SurahRow,
  type VerseRow,
  type WordRow,
} from '../db';
import { revelationLabel, surahTitle } from '../labels';

type Props = {
  settings: Settings;
  focusSurah: number | null;
  focusNonce: number;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
};

export function ReadingScreen({ settings, focusSurah, focusNonce, updateSettings }: Props) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const arabicFont = useArabicFont();
  const { script } = useArabicScript();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const [surahs, setSurahs] = useState<SurahRow[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [verses, setVerses] = useState<VerseRow[]>([]);
  const [words, setWords] = useState<WordRow[]>([]);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [learned, setLearned] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<WordRow | null>(null);
  const [loadedFor, setLoadedFor] = useState<number | null>(null);
  const [booting, setBooting] = useState(true);

  const showGlosses = settings.showGlosses;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [list, knownIds, learnedIds] = await Promise.all([
        getSurahs(db),
        getKnownLemmaIds(db),
        getLearnedIds(db),
      ]);
      if (cancelled) return;
      setSurahs(list);
      setKnown(knownIds);
      setLearned(learnedIds);
      setBooting(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([getKnownLemmaIds(db), getLearnedIds(db)]).then(([knownIds, learnedIds]) => {
        if (!alive) return;
        setKnown(knownIds);
        setLearned(learnedIds);
      });
      return () => {
        alive = false;
      };
    }, [db]),
  );

  const openSurah = useCallback(
    (number: number) => {
      setSelected(number);
      setQuery('');
      updateSettings({ lastSurah: number, lastAyah: 1 });
    },
    [updateSettings],
  );

  // Router'dan gelen "sûre aç" isteğini render sırasında uygula (effect içinde setState yok).
  const [handledNonce, setHandledNonce] = useState(focusNonce);
  if (focusNonce !== handledNonce) {
    setHandledNonce(focusNonce);
    if (focusSurah != null) {
      setSelected(focusSurah);
      setQuery('');
    }
  }

  useEffect(() => {
    if (focusSurah == null) return;
    updateSettings({ lastSurah: focusSurah, lastAyah: 1 });
  }, [focusNonce, focusSurah, updateSettings]);

  useEffect(() => {
    if (selected == null) return;
    let cancelled = false;
    Promise.all([getVerses(db, selected), getWordsOfSurah(db, selected)]).then(([verseRows, wordRows]) => {
      if (cancelled) return;
      setVerses(verseRows);
      setWords(wordRows);
      setLoadedFor(selected);
    });
    return () => {
      cancelled = true;
    };
  }, [db, selected]);

  const loading = selected != null && loadedFor !== selected;

  const wordsByVerse = useMemo(() => {
    const map = new Map<string, WordRow[]>();
    for (const word of words) {
      const list = map.get(word.verse_key);
      if (list) list.push(word);
      else map.set(word.verse_key, [word]);
    }
    return map;
  }, [words]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-US');
    if (!q) return surahs;
    return surahs.filter((s) => {
      const haystack = `${s.number} ${s.name_tr} ${s.name_en} ${s.name_latin} ${s.name_arabic}`.toLocaleLowerCase(
        lang === 'tr' ? 'tr-TR' : 'en-US',
      );
      return haystack.includes(q);
    });
  }, [surahs, query, lang]);

  const current = surahs.find((s) => s.number === selected) ?? null;

  const openWord = (word: WordRow) => {
    setDetail(word);
  };

  const handleAdd = async () => {
    if (!detail?.lemma_id) return;
    await addCardIfMissing(db, detail.lemma_id);
    setKnown((prev) => new Set(prev).add(detail.lemma_id as string));
  };

  const handleLearn = async () => {
    if (!detail?.lemma_id) return;
    const id = detail.lemma_id;
    await markLearned(db, id);
    setKnown((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setLearned((prev) => new Set(prev).add(id));
  };

  const handleUnlearn = async () => {
    if (!detail?.lemma_id) return;
    const id = detail.lemma_id;
    await unmarkLearned(db, id);
    setLearned((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const toggleGlosses = () => {
    updateSettings({ showGlosses: !showGlosses });
  };

  if (booting) return <Loading label={t('loading_preparing')} />;

  if (selected == null) {
    return (
      <SafeAreaView edges={['top']} style={styles.safe}>
        <View style={styles.screen}>
          <View style={styles.listHeader}>
            <Text style={styles.title}>{t('reading_title')}</Text>
            <Text style={styles.subtitle}>{t('choose_surah')}</Text>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('search_surah')}
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                returnKeyType="search"
              />
              {query.length > 0 ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.number)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<EmptyState title={t('search_surah')} icon="search-outline" />}
            renderItem={({ item }) => (
              <Pressable onPress={() => openSurah(item.number)} style={({ pressed }) => [styles.surahRow, pressed && styles.pressed]}>
                <View style={styles.surahNumber}>
                  <Text style={styles.surahNumberText}>{item.number}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.surahName}>{surahTitle(item, lang)}</Text>
                  <Text style={styles.surahMeta}>
                    {item.verses_count}{' '}
                    {lang === 'en' && item.verses_count !== 1 ? t('verses') : t('verse_short')} ·{' '}
                    {revelationLabel(item.revelation_place, t)}
                  </Text>
                </View>
                <ArabicText style={styles.surahArabic}>{item.name_arabic}</ArabicText>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            )}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.screen}>
        <View style={styles.readerHeader}>
          <Pressable onPress={() => setSelected(null)} hitSlop={10} style={styles.iconButton}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.readerTitle}>
              {current ? `${current.number}. ${surahTitle(current, lang)}` : ''}
            </Text>
            <Text style={styles.readerMeta}>
              {current
                ? `${current.verses_count} ${lang === 'en' && current.verses_count !== 1 ? t('verses') : t('verse_short')} · ${revelationLabel(current.revelation_place, t)}`
                : ''}
            </Text>
          </View>
          <Pressable onPress={toggleGlosses} hitSlop={10} style={[styles.iconButton, showGlosses && styles.iconButtonActive]}>
            <Ionicons name={showGlosses ? 'eye' : 'eye-off-outline'} size={18} color={showGlosses ? colors.primary : colors.textMuted} />
          </Pressable>
        </View>

        <View style={styles.hintRow}>
          <Ionicons name="hand-left-outline" size={13} color={colors.textMuted} />
          <Text style={styles.hintText}>{t('tap_word_hint')}</Text>
        </View>

        {loading ? (
          <Loading label={t('loading_preparing')} />
        ) : (
          <FlatList
            data={verses}
            keyExtractor={(item) => item.key}
            contentContainerStyle={styles.verseList}
            showsVerticalScrollIndicator={false}
            initialNumToRender={8}
            windowSize={7}
            renderItem={({ item }) => (
              <View style={styles.verseCard}>
                <View style={styles.verseCardTop}>
                  <Text style={styles.verseRef}>{item.key}</Text>
                  <ArabicText style={styles.verseRefArabic}>
                    {current ? `${current.name_arabic} ${item.ayah}` : ''}
                  </ArabicText>
                </View>

                <Text style={[styles.verseArabic, arabicFont]}>
                  {(wordsByVerse.get(item.key) ?? []).length > 0
                    ? (wordsByVerse.get(item.key) ?? []).map((word, i, arr) => {
                        // Türk mushafında iki satır tek kelime olabilir (ذُوالْفَضْلِ); bir kez yaz.
                        const sharesPiece =
                          script === 'abay' && i > 0 && word.dy_start != null && arr[i - 1].dy_start === word.dy_start;
                        if (sharesPiece) return null;
                        return (
                          <Text
                            key={word.id}
                            onPress={() => openWord(word)}
                            style={word.lemma_id && known.has(word.lemma_id) ? styles.wordKnown : undefined}
                          >
                            {word.surface}
                            {i < arr.length - 1 ? ' ' : ''}
                          </Text>
                        );
                      })
                    : item.text_uthmani}
                </Text>

                {showGlosses ? (
                  <View style={styles.glossList}>
                    {(wordsByVerse.get(item.key) ?? []).map((word) => (
                      <Pressable key={word.id} onPress={() => openWord(word)} style={styles.glossRow}>
                        <Text style={styles.glossText} numberOfLines={2}>
                          {(lang === 'tr' ? word.gloss_tr : word.gloss_en) || (lang === 'tr' ? word.meaning_tr : word.meaning_en) || '—'}
                        </Text>
                        <Text style={[styles.glossArabic, arabicFont]}>{word.surface}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {item.meal_tr || item.meal_en ? (
                  <Text style={styles.meal}>
                    {lang === 'tr' ? item.meal_tr ?? item.meal_en : item.meal_en ?? item.meal_tr}
                  </Text>
                ) : (
                  <Text style={styles.mealMissing}>{t('translation_missing')}</Text>
                )}
              </View>
            )}
            ListFooterComponent={<Text style={styles.footer}>{t('credit_title')}: Tanzil · QAC · quran.com</Text>}
          />
        )}

        <Modal visible={detail != null} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
          <Pressable style={styles.backdrop} onPress={() => setDetail(null)}>
            <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
              {detail ? (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.sheetContent, { paddingBottom: spacing.xxl + insets.bottom }]}>
                  <View style={styles.sheetHandle} />
                  <View style={styles.sheetHeader}>
                    <ArabicText style={styles.sheetArabic}>{detail.surface}</ArabicText>
                    <Pressable onPress={() => setDetail(null)} hitSlop={10} style={styles.sheetClose}>
                      <Ionicons name="close" size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  {detail.translit ? <Text style={styles.sheetTranslit}>{detail.translit}</Text> : null}

                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetLabel}>{t('context_meaning')}</Text>
                    <Text style={styles.sheetValue}>
                      {(lang === 'tr' ? detail.gloss_tr : detail.gloss_en) || '—'}
                    </Text>
                  </View>

                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetLabel}>{t('dictionary_meaning')}</Text>
                    <Text style={styles.sheetValue}>
                      {(lang === 'tr' ? detail.meaning_tr : detail.meaning_en) ||
                        (lang === 'tr' ? detail.meaning_en : detail.meaning_tr) ||
                        '—'}
                    </Text>
                  </View>

                  <View style={styles.sheetMetaRow}>
                    {detail.root ? <Pill label={`${t('root')}: ${isolateRtl(detail.root)}`} tone="gold" /> : null}
                    {detail.occurrences ? (
                      <Pill label={`${detail.occurrences} ${t('occurrences')}`} tone="green" />
                    ) : null}
                  </View>

                  {detail.lemma_id ? (
                    detail.is_function ? (
                      <View style={styles.learnedRow}>
                        <Ionicons name="git-branch-outline" size={16} color={colors.line} />
                        <Text style={styles.learnedText}>{t('functions_learned_here')}</Text>
                      </View>
                    ) : learned.has(detail.lemma_id) ? (
                      <>
                        <View style={styles.learnedRow}>
                          <Ionicons name="checkmark-done" size={16} color={colors.line} />
                          <Text style={styles.learnedText}>{t('learned_in_cards')}</Text>
                        </View>
                        <Pressable onPress={handleUnlearn} style={styles.learnButton}>
                          <Ionicons name="arrow-undo-outline" size={16} color={colors.line} />
                          <Text style={styles.learnButtonText}>{t('unmark_learned')}</Text>
                        </Pressable>
                      </>
                    ) : (
                      <>
                        {known.has(detail.lemma_id) ? (
                          <View style={styles.inCardsRow}>
                            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                            <Text style={styles.inCardsText}>{t('in_cards')}</Text>
                          </View>
                        ) : (
                          <Pressable onPress={handleAdd} style={styles.addButton}>
                            <Ionicons name="add" size={18} color={colors.onPrimary} />
                            <Text style={styles.addButtonText}>{t('add_to_cards')}</Text>
                          </Pressable>
                        )}
                        <Pressable onPress={handleLearn} style={styles.learnButton}>
                          <Ionicons name="checkmark-done-outline" size={16} color={colors.primary} />
                          <Text style={styles.learnButtonText}>{t('mark_learned')}</Text>
                        </Pressable>
                      </>
                    )
                  ) : null}

                  <Text style={styles.sheetRef}>{detail.verse_key}</Text>
                </ScrollView>
              ) : (
                <ActivityIndicator />
              )}
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    listHeader: {
      padding: spacing.lg,
      paddingBottom: spacing.sm,
    },
    title: {
      fontSize: 28,
      fontFamily: fonts.display,
      color: colors.primary,
    },
    subtitle: {
      marginTop: 2,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    searchBox: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      height: 44,
    },
    searchInput: {
      flex: 1,
      fontSize: Platform.OS === 'web' ? 16 : 14,
      fontFamily: fonts.regular,
      color: colors.text,
      paddingVertical: 0,
    },
    listContent: {
      paddingHorizontal: spacing.lg,
      paddingBottom: 120,
    },
    surahRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      marginBottom: spacing.sm,
    },
    pressed: {
      opacity: 0.75,
    },
    surahNumber: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    surahNumberText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    surahName: {
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    surahMeta: {
      marginTop: 2,
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    surahArabic: {
      fontSize: 18,
      lineHeight: 32,
      color: colors.textMuted,
    },
    readerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
    },
    iconButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconButtonActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primarySoft,
    },
    readerTitle: {
      fontSize: 17,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    readerMeta: {
      marginTop: 1,
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    hintRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    hintText: {
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    verseList: {
      padding: spacing.lg,
      paddingBottom: 120,
      gap: spacing.md,
    },
    verseCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
    },
    verseCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    verseRef: {
      fontSize: 11,
      fontFamily: fonts.bold,
      color: colors.accent,
      letterSpacing: 0.5,
    },
    verseRefArabic: {
      fontSize: 12,
      lineHeight: 22,
      color: colors.textMuted,
    },
    verseArabic: {
      fontSize: 28,
      lineHeight: 54,
      color: colors.text,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    wordKnown: {
      color: colors.primary,
    },
    meal: {
      marginTop: spacing.sm,
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 21,
      color: colors.textMuted,
    },
    mealMissing: {
      marginTop: spacing.sm,
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    glossList: {
      marginTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.sm,
      gap: 2,
    },
    glossRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingVertical: 4,
    },
    glossText: {
      flex: 1,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    glossArabic: {
      fontSize: 17,
      lineHeight: 30,
      color: colors.text,
      writingDirection: 'rtl',
    },
    footer: {
      marginTop: spacing.lg,
      textAlign: 'center',
      fontSize: 10,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    backdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      maxHeight: '78%',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    sheetContent: {
      paddingBottom: spacing.xxl,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 42,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.border,
      marginBottom: spacing.md,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetArabic: {
      fontSize: 36,
      lineHeight: 64,
      color: colors.text,
    },
    sheetClose: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetTranslit: {
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    sheetSection: {
      marginTop: spacing.md,
    },
    sheetLabel: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
      marginBottom: 4,
    },
    sheetValue: {
      fontSize: 18,
      fontFamily: fonts.semibold,
      color: colors.text,
      lineHeight: 26,
    },
    sheetMetaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    addButton: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: 13,
    },
    addButtonText: {
      color: colors.onPrimary,
      fontSize: 14,
      fontFamily: fonts.bold,
    },
    inCardsRow: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.md,
    },
    inCardsText: {
      color: colors.primary,
      fontSize: 13,
      fontFamily: fonts.bold,
    },
    learnedRow: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.md,
    },
    learnedText: {
      color: colors.line,
      fontSize: 13,
      fontFamily: fonts.bold,
    },
    learnButton: {
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceAlt,
    },
    learnButtonText: {
      color: colors.primary,
      fontSize: 13,
      fontFamily: fonts.bold,
    },
    sheetRef: {
      marginTop: spacing.md,
      textAlign: 'center',
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
  }),
);
