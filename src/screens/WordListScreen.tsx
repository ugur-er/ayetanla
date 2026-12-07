import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { useAppSettings } from '../context/settings';
import { stageLabelKey } from '../stages';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, EmptyState, Loading, Pill } from '../components/ui';
import { addCardIfMissing, getStageWords, type StageWord } from '../db';

type Filter = 'all' | 'new' | 'cards';

/**
 * Seçili kademedeki bütün kelimeler (İlk 100 seçiliyse 100 kelime, İlk 500
 * seçiliyse 500...). Kartlarda olanlar işaretlidir; diğerleri tek dokunuşla
 * desteye eklenir.
 */
export function WordListScreen() {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const { settings } = useAppSettings();
  const [words, setWords] = useState<StageWord[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getStageWords(db, settings.stage).then((rows) => {
        if (!cancelled) setWords(rows);
      });
      return () => {
        cancelled = true;
      };
    }, [db, settings.stage]),
  );

  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const visible = useMemo(() => {
    if (!words) return [];
    const q = query.trim().toLocaleLowerCase(locale);
    return words.filter((word) => {
      if (filter === 'cards' && !word.in_cards) return false;
      if (filter === 'new' && (word.in_cards || word.learned || word.is_function)) return false;
      if (!q) return true;
      const haystack = `${word.arabic} ${word.translit ?? ''} ${word.meaning_tr ?? ''} ${word.meaning_en ?? ''} ${word.root ?? ''}`;
      return haystack.toLocaleLowerCase(locale).includes(q);
    });
  }, [words, filter, query, locale]);

  const add = async (word: StageWord) => {
    await addCardIfMissing(db, word.id);
    setWords((rows) => rows?.map((row) => (row.id === word.id ? { ...row, in_cards: 1 } : row)) ?? rows);
  };

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/cards');
  };

  if (!words) return <Loading label={t('loading_preparing')} />;

  const inCards = words.filter((word) => word.in_cards).length;
  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t('words_filter_all') },
    { key: 'new', label: t('words_filter_new') },
    { key: 'cards', label: t('words_filter_cards') },
  ];

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Pressable onPress={back} hitSlop={10} style={styles.iconButton} accessibilityLabel={t('back')}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {t('words_title')} · {t(stageLabelKey(settings.stage))}
          </Text>
          <Text style={styles.subtitle}>{t('words_count', { n: words.length, c: inCards })}</Text>
        </View>
      </View>

      <View style={styles.filters}>
        {filters.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => setFilter(item.key)}
            style={[styles.filter, filter === item.key && styles.filterActive]}
          >
            <Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('cards_search')}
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

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={20}
        ListHeaderComponent={<Text style={styles.note}>{t('words_note')}</Text>}
        ListEmptyComponent={<EmptyState title={t('no_results')} icon="search-outline" />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rank}>{item.rank}</Text>
            <View style={styles.rowMain}>
              <ArabicText style={styles.arabic}>{item.arabic}</ArabicText>
              {item.translit ? <Text style={styles.translit}>{item.translit}</Text> : null}
              <Text style={styles.meaning}>{meaningOf(item, lang)}</Text>
            </View>
            <View style={styles.status}>
              {item.in_cards ? (
                <Pill label={t('words_in_cards')} tone="green" />
              ) : item.learned ? (
                <Pill label={t('words_learned')} tone="gold" />
              ) : item.is_function ? (
                <Pill label={t('words_function')} />
              ) : (
                <Pressable
                  onPress={() => add(item)}
                  hitSlop={6}
                  style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
                  accessibilityLabel={`${t('words_add')}: ${item.arabic}`}
                >
                  <Ionicons name="add" size={16} color={colors.onPrimary} />
                  <Text style={styles.addText}>{t('words_add')}</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}
      />
    </View>
  );
}

function meaningOf(word: StageWord, lang: 'tr' | 'en'): string {
  const primary = lang === 'tr' ? word.meaning_tr : word.meaning_en;
  const secondary = lang === 'tr' ? word.meaning_en : word.meaning_tr;
  return (primary || secondary || '—').trim();
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    subtitle: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    filters: {
      flexDirection: 'row',
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
      gap: spacing.sm,
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.md,
      padding: 4,
    },
    filter: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 8,
      borderRadius: radius.sm,
    },
    filterActive: {
      backgroundColor: colors.surface,
    },
    filterText: {
      fontSize: 12,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    filterTextActive: {
      color: colors.primary,
      fontFamily: fonts.bold,
    },
    searchBox: {
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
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
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.text,
    },
    listContent: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xl * 2,
      gap: spacing.sm,
    },
    note: {
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 18,
      color: colors.textMuted,
      marginBottom: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    rank: {
      width: 34,
      fontSize: 11,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    rowMain: {
      flex: 1,
    },
    arabic: {
      fontSize: 24,
      lineHeight: 42,
      color: colors.text,
      textAlign: 'right',
    },
    translit: {
      fontSize: 12,
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    meaning: {
      marginTop: 2,
      fontSize: 14,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    status: {
      alignItems: 'flex-end',
    },
    addButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
    },
    addText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.onPrimary,
    },
    pressed: {
      opacity: 0.7,
    },
  }),
);
