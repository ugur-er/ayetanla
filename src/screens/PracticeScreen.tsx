import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText } from '../components/ui';
import {
  addCardIfMissing,
  countFamiliarCandidates,
  getFunctionProgress,
  getWordOfDay,
  hasCard,
  isLearned,
  type FunctionProgress,
  type LemmaRow,
  type Settings,
} from '../db';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Props = {
  settings: Settings;
  /** Bir turu ya da ekranı açar ('/context', '/roots', '/functions', '/quiz', '/familiar'). */
  onOpen: (href: string) => void;
};

/** Pratik: günün görevi dışındaki turlar tek yerde. */
export function PracticeScreen({ settings, onOpen }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const [functions, setFunctions] = useState<FunctionProgress | null>(null);
  const [familiar, setFamiliar] = useState(0);
  const [word, setWord] = useState<LemmaRow | null>(null);
  const [wordState, setWordState] = useState<'none' | 'cards' | 'learned'>('none');

  const load = useCallback(async () => {
    const [nextFunctions, nextFamiliar, nextWord] = await Promise.all([
      getFunctionProgress(db),
      countFamiliarCandidates(db, settings),
      getWordOfDay(db, settings.stage),
    ]);
    setFunctions(nextFunctions);
    setFamiliar(nextFamiliar);
    setWord(nextWord);
    if (nextWord) {
      const [learned, inCards] = await Promise.all([isLearned(db, nextWord.id), hasCard(db, nextWord.id)]);
      setWordState(learned ? 'learned' : inCards ? 'cards' : 'none');
    }
  }, [db, settings]);

  useFocusEffect(
    useCallback(() => {
      load().catch((error) => console.error('Pratik ekranı yüklenemedi:', error));
    }, [load]),
  );

  const tiles: { href: string; icon: IconName; title: string; sub: string }[] = [
    { href: '/context', icon: 'reader-outline', title: t('practice_context'), sub: t('practice_context_sub') },
    { href: '/roots', icon: 'git-network-outline', title: t('practice_roots'), sub: t('practice_roots_sub') },
    {
      href: '/functions',
      icon: 'link-outline',
      title: t('practice_functions'),
      sub: functions ? `${functions.mastered} / ${functions.total}` : t('practice_functions_sub'),
    },
    { href: '/quiz', icon: 'flash-outline', title: t('practice_quiz'), sub: t('practice_quiz_sub') },
  ];

  const meaning = word ? ((lang === 'tr' ? word.meaning_tr : word.meaning_en) || word.meaning_en || '').trim() : '';

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>{t('tab_practice')}</Text>
        <Text style={styles.subtitle}>{t('practice_subtitle')}</Text>

        <View style={styles.grid}>
          {tiles.map((tile) => (
            <Pressable
              key={tile.href}
              onPress={() => onOpen(tile.href)}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <View style={styles.tileIcon}>
                <Ionicons name={tile.icon} size={22} color={colors.primary} />
              </View>
              <View>
                <Text style={styles.tileTitle}>{tile.title}</Text>
                <Text style={styles.tileSub} numberOfLines={1}>
                  {tile.sub}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        {familiar > 0 ? (
          <Pressable
            onPress={() => onOpen('/familiar')}
            style={({ pressed }) => [styles.strip, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
            <View style={styles.stripMain}>
              <Text style={styles.tileTitle}>{t('practice_familiar')}</Text>
              <Text style={styles.tileSub}>{t('practice_familiar_sub', { n: familiar })}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}

        {word ? (
          <View style={styles.strip}>
            <View style={styles.stripMain}>
              <Text style={styles.label}>{t('word_of_day')}</Text>
              <Text style={styles.tileTitle} numberOfLines={1}>
                {meaning}
              </Text>
            </View>
            <ArabicText style={styles.wordArabic}>{word.arabic}</ArabicText>
            {wordState === 'none' ? (
              <Pressable
                onPress={async () => {
                  await addCardIfMissing(db, word.id);
                  setWordState('cards');
                }}
                hitSlop={8}
                style={styles.addButton}
                accessibilityLabel={t('add_to_cards')}
              >
                <Ionicons name="add" size={20} color={colors.onPrimary} />
              </Pressable>
            ) : (
              <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
            )}
          </View>
        ) : null}
      </ScrollView>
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
    content: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    title: {
      fontSize: 28,
      fontFamily: fonts.display,
      color: colors.text,
    },
    subtitle: {
      marginTop: spacing.xs,
      fontSize: 16,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: spacing.md,
      marginTop: spacing.xl,
    },
    tile: {
      width: '48%',
      minHeight: 124,
      justifyContent: 'space-between',
      padding: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    tileIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
    },
    tileTitle: {
      fontSize: 16,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    tileSub: {
      marginTop: 2,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    strip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    stripMain: {
      flex: 1,
    },
    label: {
      fontSize: 12,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    wordArabic: {
      fontSize: 26,
      lineHeight: 46,
      color: colors.text,
    },
    addButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
    },
    pressed: {
      opacity: 0.75,
    },
  }),
);
