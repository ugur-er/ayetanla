import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Lang } from '../i18n';
import { fonts, makeStyles, radius, spacing } from '../theme';
import { ArabicText } from './ui';

/**
 * Tanıtım resimleri. Görsel dosyası yerine uygulamanın kendi parçalarıyla
 * çizilir; böylece gece/gündüz temasında ve iki dilde net kalır.
 */

/** Resim alanı; kısa ekranda küçülür ki altındaki metin kesilmesin. */
function Stage({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  const { height } = useWindowDimensions();
  return <View style={[styles.stage, height < 700 && styles.stageShort]}>{children}</View>;
}

/** 1. sayfa: üst üste duran kelime kartları. */
export function CardsArt({ lang }: { lang: Lang }) {
  const styles = useStyles();
  return (
    <Stage>
      <View style={[styles.card, styles.cardBack]} />
      <View style={[styles.card, styles.cardFront]}>
        <ArabicText style={styles.cardArabic}>قَالَ</ArabicText>
        <Text style={styles.cardMeaning}>{lang === 'tr' ? 'demek' : 'to say'}</Text>
      </View>
    </Stage>
  );
}

/** 2. sayfa: Arapçası renkli, mealdeki karşılığı kalın bir âyet (1:4). */
export function VerseArt({ lang }: { lang: Lang }) {
  const styles = useStyles();
  const meal =
    lang === 'tr'
      ? { before: 'Din ', word: 'gününün', after: ' mâlikidir.' }
      : { before: 'Sovereign of the ', word: 'Day', after: ' of Recompense.' };
  return (
    <Stage>
      <View style={styles.verse}>
        <ArabicText style={styles.verseArabic}>
          مَالِكِ <Text style={styles.verseWord}>يَوْمِ</Text> الدِّينِ
        </ArabicText>
        <Text style={styles.verseMeal}>
          {meal.before}
          <Text style={styles.verseMealWord}>{meal.word}</Text>
          {meal.after}
        </Text>
      </View>
    </Stage>
  );
}

/** 3. sayfa: seri alevi ve dolan günler. */
export function StreakArt() {
  const styles = useStyles();
  return (
    <Stage>
      <Text style={styles.flame}>🔥</Text>
      <View style={styles.week}>
        {[0, 1, 2, 3, 4, 5, 6].map((day) => (
          <View key={day} style={[styles.day, day < 5 && styles.dayDone]} />
        ))}
      </View>
    </Stage>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    stage: {
      height: 240,
      borderRadius: radius.xl,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    stageShort: {
      height: 168,
    },
    card: {
      position: 'absolute',
      width: 168,
      height: 132,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    cardBack: {
      transform: [{ rotate: '8deg' }, { translateX: 18 }, { translateY: 10 }],
      opacity: 0.6,
    },
    cardFront: {
      transform: [{ rotate: '-4deg' }],
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
    cardArabic: {
      fontSize: 40,
      lineHeight: 70,
      color: colors.text,
    },
    cardMeaning: {
      fontSize: 16,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    verse: {
      width: '84%',
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      padding: spacing.lg,
      alignItems: 'center',
      gap: spacing.sm,
    },
    verseArabic: {
      fontSize: 26,
      lineHeight: 50,
      color: colors.text,
      textAlign: 'center',
    },
    verseWord: {
      color: colors.primary,
      fontWeight: '700',
    },
    verseMeal: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
    },
    verseMealWord: {
      fontFamily: fonts.bold,
      color: colors.text,
    },
    flame: {
      fontSize: 52,
      marginBottom: spacing.md,
    },
    week: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    day: {
      width: 26,
      height: 26,
      borderRadius: radius.sm,
      backgroundColor: colors.surface,
    },
    dayDone: {
      backgroundColor: colors.primary,
    },
  }),
);
