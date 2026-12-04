import React, { Suspense, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider, deleteDatabaseAsync } from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { I18nProvider } from '../i18n';
import { colors, spacing } from '../theme';
import { initUserSchema } from '../db';
import { SettingsProvider, useAppSettings } from '../context/settings';
import { CONTENT_VERSION } from '../content-version';
import { backupUserData } from '../content-update';

function BootScreen() {
  return (
    <View style={styles.boot}>
      <Text style={styles.bootBrand}>Suffa</Text>
      <Text style={styles.bootTagline}>Okuyabildiğin âyetleri artık anla</Text>
      <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      <Text style={styles.bootText}>Hazırlanıyor…</Text>
      <Text style={styles.bootHint}>İlk açılışta içerik veritabanı kopyalanır (13 MB).</Text>
    </View>
  );
}

interface BoundaryState {
  error: Error | null;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.boot}>
          <Text style={styles.errorTitle}>Bir sorun oluştu</Text>
          <Text style={styles.errorBody}>{this.state.error.message}</Text>
          <Pressable onPress={() => this.setState({ error: null })} style={styles.retry}>
            <Text style={styles.retryText}>Tekrar dene</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const CONTENT_MARKER = `${FileSystem.documentDirectory}content-version.txt`;
const WEB_MARKER_KEY = 'suffa-content-version';
const IS_WEB = Platform.OS === 'web';

/** Sürüm işaretini platforma göre okur (web'de localStorage). */
async function readContentMarker(): Promise<string | null> {
  if (IS_WEB) {
    try {
      return globalThis.localStorage?.getItem(WEB_MARKER_KEY) ?? null;
    } catch {
      return null;
    }
  }
  try {
    return await FileSystem.readAsStringAsync(CONTENT_MARKER);
  } catch {
    return null;
  }
}

/** Sürüm işaretini platforma göre yazar. */
async function writeContentMarker(version: string): Promise<void> {
  if (IS_WEB) {
    try {
      globalThis.localStorage?.setItem(WEB_MARKER_KEY, version);
    } catch {
      // depolama kapalıysa sessizce geç
    }
    return;
  }
  await FileSystem.writeAsStringAsync(CONTENT_MARKER, version);
}

/**
 * Paketlenmiş içerik veritabanının sürümünü denetler. Sürüm değiştiyse eski
 * kopyayı siler; böylece yeni içerik ilk açılışta yeniden kopyalanır.
 */
function ContentGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const installed = await readContentMarker();
        if (installed !== CONTENT_VERSION) {
          // eski veritabanı varsa kullanıcı ilerlemesini kurtarmayı dene
          await backupUserData('suffa.db');
          try {
            await deleteDatabaseAsync('suffa.db');
          } catch {
            // veritabanı henüz yoksa sorun değil
          }
          await writeContentMarker(CONTENT_VERSION);
        }
      } catch {
        // denetim başarısız olursa mevcut veritabanıyla devam et
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) return <BootScreen />;
  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ErrorBoundary>
        <ContentGate>
          <Suspense fallback={<BootScreen />}>
            <SQLiteProvider
              databaseName="suffa.db"
              assetSource={{ assetId: require('../../assets/db/content.db') }}
              onInit={initUserSchema}
              useSuspense
            >
              <SettingsProvider fallback={<BootScreen />}>
                <LocalizedApp />
              </SettingsProvider>
            </SQLiteProvider>
          </Suspense>
        </ContentGate>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

function LocalizedApp() {
  const { settings } = useAppSettings();
  return (
    <I18nProvider lang={settings.lang}>
      <AppNavigator />
    </I18nProvider>
  );
}

function AppNavigator() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="cards" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="roots" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="functions" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="review" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  bootBrand: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -1,
  },
  bootTagline: {
    marginTop: spacing.xs,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
  },
  bootText: {
    marginTop: spacing.md,
    fontSize: 13,
    color: colors.textMuted,
  },
  bootHint: {
    marginTop: spacing.sm,
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
    opacity: 0.7,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.danger,
    textAlign: 'center',
  },
  errorBody: {
    marginTop: spacing.sm,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  retry: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: spacing.xl,
  },
  retryText: {
    color: colors.white,
    fontWeight: '700',
  },
});
