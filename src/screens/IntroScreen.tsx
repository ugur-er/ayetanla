import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing } from '../theme';
import { Button } from '../components/ui';
import { CardsArt, StreakArt, VerseArt } from '../components/IntroArt';

type Props = {
  /** Tanıtım bitince ya da geçilince çağrılır. */
  onDone: () => void;
};

const PAGES = 3;

/** Üç sayfalık kısa tanıtım: her sayfada bir resim, bir başlık, bir cümle. */
export function IntroScreen({ onDone }: Props) {
  const styles = useStyles();
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const last = index === PAGES - 1;
  const n = index + 1;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
      <View style={styles.topRow}>
        {last ? (
          <View />
        ) : (
          <Pressable onPress={onDone} hitSlop={12} accessibilityRole="button">
            <Text style={styles.skip}>{t('intro_skip')}</Text>
          </Pressable>
        )}
      </View>

      {/* Küçük ekranda ya da büyük yazı boyutunda metin düğmenin altına taşmasın. */}
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>
        {index === 0 ? <CardsArt lang={lang} /> : index === 1 ? <VerseArt lang={lang} /> : <StreakArt />}
        <Text style={styles.title}>{t(`intro_${n}_title`)}</Text>
        <Text style={styles.text}>{t(`intro_${n}_body`)}</Text>
      </ScrollView>

      <View style={styles.dots}>
        {Array.from({ length: PAGES }, (_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
      <Button label={last ? t('intro_done') : t('intro_next')} onPress={() => (last ? onDone() : setIndex((i) => i + 1))} />
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: spacing.xl,
    },
    topRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      minHeight: 24,
    },
    skip: {
      fontSize: 15,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    body: {
      flex: 1,
    },
    bodyContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingVertical: spacing.md,
    },
    title: {
      marginTop: spacing.xxl,
      fontSize: 28,
      lineHeight: 34,
      fontFamily: fonts.heavy,
      color: colors.text,
    },
    text: {
      marginTop: spacing.md,
      fontSize: 17,
      lineHeight: 25,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    dots: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: spacing.lg,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.border,
    },
    dotActive: {
      width: 24,
      backgroundColor: colors.primary,
    },
  }),
);
