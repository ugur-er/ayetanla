import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { Button } from '../components/ui';
import type { Lang } from '../i18n';
import type { Settings } from '../db';
import { STAGES, stageLabelKey } from '../stages';

type Props = {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
};

const DAILY_OPTIONS: { value: number; key: string }[] = [
  { value: 5, key: 'onboarding_goal_5' },
  { value: 10, key: 'onboarding_goal_10' },
  { value: 20, key: 'onboarding_goal_20' },
];

const STAGE_OPTIONS = STAGES.filter((stage) => stage < 3833);

export function OnboardingScreen({ settings, updateSettings }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);

  const finish = () => {
    void updateSettings({ onboarded: true });
  };

  const chooseLang = (lang: Lang) => {
    if (lang !== settings.lang) void updateSettings({ lang });
  };

  const next = () => {
    if (step < 2) setStep(step + 1);
    else finish();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
      <View style={styles.dots}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={[styles.dot, index <= step && styles.dotActive]} />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {step === 0 ? (
          <>
            <View style={styles.icon}>
              <Ionicons name="book" size={28} color={colors.primary} />
            </View>
            <Text style={styles.title}>{t('onboarding_welcome')}</Text>
            <Text style={styles.body}>{t('onboarding_intro')}</Text>

            <Text style={styles.sectionLabel}>{t('onboarding_lang_title')}</Text>
            <View style={styles.optionColumn}>
              <OptionCard
                label="Türkçe"
                selected={settings.lang === 'tr'}
                onPress={() => chooseLang('tr')}
              />
              <OptionCard
                label="English"
                selected={settings.lang === 'en'}
                onPress={() => chooseLang('en')}
              />
            </View>
            <Text style={styles.note}>{t('onboarding_lang_body')}</Text>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <View style={styles.icon}>
              <Ionicons name="sunny-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.title}>{t('onboarding_goal_title')}</Text>
            <Text style={styles.body}>{t('onboarding_goal_body')}</Text>

            <View style={styles.optionColumn}>
              {DAILY_OPTIONS.map((option) => (
                <OptionCard
                  key={option.value}
                  label={t(option.key)}
                  selected={settings.dailyNew === option.value}
                  onPress={() => void updateSettings({ dailyNew: option.value })}
                />
              ))}
            </View>
            <Text style={styles.note}>{t('settings_daily_note')}</Text>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <View style={styles.icon}>
              <Ionicons name="trail-sign-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.title}>{t('onboarding_stage_title')}</Text>
            <Text style={styles.body}>{t('onboarding_stage_body')}</Text>

            <View style={styles.optionColumn}>
              {STAGE_OPTIONS.map((stage) => (
                <OptionCard
                  key={stage}
                  label={t(stageLabelKey(stage))}
                  selected={settings.stage === stage}
                  onPress={() => void updateSettings({ stage })}
                />
              ))}
            </View>
            <Text style={styles.note}>{t('settings_stage_note')}</Text>
          </>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 ? (
          <Button
            label={t('onboarding_back')}
            onPress={() => setStep(step - 1)}
            variant="ghost"
            style={styles.backButton}
          />
        ) : null}
        <Button
          label={step === 2 ? t('onboarding_finish') : t('onboarding_next')}
          onPress={next}
          icon={step === 2 ? 'checkmark' : 'arrow-forward'}
          style={styles.nextButton}
        />
      </View>
    </View>
  );
}

function OptionCard({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.optionSelected,
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{label}</Text>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={20}
        color={selected ? colors.primary : colors.textMuted}
      />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: spacing.lg,
    },
    dots: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 6,
      marginBottom: spacing.lg,
    },
    dot: {
      width: 22,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
    },
    dotActive: {
      backgroundColor: colors.primary,
    },
    content: {
      flexGrow: 1,
      paddingBottom: spacing.xl,
    },
    icon: {
      width: 56,
      height: 56,
      borderRadius: radius.lg,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    title: {
      fontSize: 26,
      fontFamily: fonts.display,
      color: colors.text,
      letterSpacing: -0.4,
    },
    body: {
      marginTop: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 21,
      color: colors.textMuted,
    },
    sectionLabel: {
      marginTop: spacing.xl,
      marginBottom: spacing.sm,
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    optionColumn: {
      marginTop: spacing.xl,
      gap: spacing.sm,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 15,
      paddingHorizontal: spacing.md,
    },
    optionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    optionText: {
      fontSize: 15,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    optionTextSelected: {
      color: colors.primary,
      fontFamily: fonts.bold,
    },
    note: {
      marginTop: spacing.md,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 17,
      color: colors.textMuted,
    },
    footer: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingTop: spacing.md,
    },
    backButton: {
      flex: 1,
    },
    nextButton: {
      flex: 2,
    },
  }),
);
