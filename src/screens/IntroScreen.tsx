import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { Button } from '../components/ui';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Tanıtım adımları: her biri bir özelliği anlatır (metinler i18n'de intro_N_*). */
const SLIDES: { icon: IconName }[] = [
  { icon: 'book' },
  { icon: 'sunny-outline' },
  { icon: 'repeat-outline' },
  { icon: 'albums-outline' },
  { icon: 'hand-left-outline' },
  { icon: 'reader-outline' },
  { icon: 'git-network-outline' },
  { icon: 'git-branch-outline' },
  { icon: 'flash-outline' },
  { icon: 'book-outline' },
  { icon: 'trail-sign-outline' },
  { icon: 'settings-outline' },
];

type Props = {
  /** Tanıtım bitince ya da geçilince çağrılır. */
  onDone: () => void;
};

/** Uygulamanın bütün özelliklerini adım adım anlatan öğretici tanıtım. */
export function IntroScreen({ onDone }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;
  const n = index + 1;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]}>
      <View style={styles.topRow}>
        <Text style={styles.counter}>
          {n} / {SLIDES.length}
        </Text>
        {last ? null : (
          <Pressable onPress={onDone} hitSlop={10} accessibilityRole="button">
            <Text style={styles.skip}>{t('intro_skip')}</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive, i < index && styles.dotDone]} />
        ))}
      </View>

      <ScrollView
        key={index}
        style={styles.card}
        contentContainerStyle={styles.cardContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.iconGlow}>
          <Ionicons name={slide.icon} size={30} color={colors.primary} />
        </View>
        <Text style={styles.title}>{t(`intro_${n}_title`)}</Text>
        <Text style={styles.body}>{t(`intro_${n}_body`)}</Text>
      </ScrollView>

      <View style={styles.actions}>
        {index > 0 ? (
          <Button
            label={t('intro_back')}
            variant="secondary"
            icon="chevron-back"
            onPress={() => setIndex((i) => Math.max(0, i - 1))}
            style={styles.action}
          />
        ) : null}
        <Button
          label={last ? t('intro_done') : t('intro_next')}
          icon={last ? 'checkmark' : 'chevron-forward'}
          onPress={() => (last ? onDone() : setIndex((i) => i + 1))}
          style={styles.action}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: spacing.lg,
    },
    topRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    counter: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    skip: {
      fontSize: 13,
      fontFamily: fonts.semibold,
      color: colors.primary,
    },
    dots: {
      flexDirection: 'row',
      gap: 4,
      marginTop: spacing.sm,
    },
    dot: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
    },
    dotActive: {
      backgroundColor: colors.primary,
    },
    dotDone: {
      backgroundColor: colors.accent,
    },
    card: {
      flex: 1,
      marginTop: spacing.lg,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
    },
    cardContent: {
      padding: spacing.xl,
      gap: spacing.md,
    },
    iconGlow: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.glow,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 24,
      fontFamily: fonts.display,
      color: colors.text,
    },
    body: {
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 22,
      color: colors.text,
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.lg,
    },
    action: {
      flex: 1,
    },
  }),
);
