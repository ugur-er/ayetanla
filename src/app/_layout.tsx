import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { SQLiteProvider, deleteDatabaseAsync, openDatabaseAsync, useSQLiteContext } from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { loadAsync as loadFontAsync, useFonts } from 'expo-font';
// Yalnızca kullanılan kalınlıklar; paketin ana girişi tüm kalınlıkları
// (≈5 MB) uygulamaya gömerdi.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_400Regular_Italic } from '@expo-google-fonts/inter/400Regular_Italic';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_700Bold_Italic } from '@expo-google-fonts/inter/700Bold_Italic';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat/800ExtraBold';
import { I18nProvider } from '../i18n';
import { ThemeProvider, fonts, makeStyles, spacing, useColors, useTheme } from '../theme';
import { applyArabicScript, initUserSchema, type ArabicScript } from '../db';
import { ABAY_FONT, ABAY_FONT_SOURCE, ArabicScriptProvider } from '../arabic-script';
import { SettingsProvider, useAppSettings } from '../context/settings';
import { CONTENT_VERSION } from '../content-version';
import { DB_NAME, LEGACY_DB_NAME, backupUserData, migrateLegacyDatabase } from '../content-update';

const IS_WEB = Platform.OS === 'web';
const CONTENT_MARKER = `${FileSystem.documentDirectory}content-version.txt`;

function BootScreen() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.boot}>
      <Text style={styles.bootBrand}>Ayetanla</Text>
      <Text style={styles.bootTagline}>Okuyabildiğin âyetleri artık anla</Text>
      <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      <Text style={styles.bootText}>Hazırlanıyor…</Text>
      <Text style={styles.bootHint}>
        {IS_WEB
          ? 'İlk açılışta içerik indirilir (14 MB); yavaş bağlantıda birkaç dakika sürebilir.'
          : 'İlk açılışta içerik veritabanı kopyalanır (14 MB).'}
      </Text>
    </View>
  );
}

/** Web'de sayfayı güvenli biçimde yeniler. */
function reloadPage() {
  try {
    (globalThis as { location?: { reload?: () => void } }).location?.reload?.();
  } catch {
    // tarayıcı dışında yok say
  }
}

/** Web tarayıcısı gerekli API'leri sunuyor mu? */
function isWebSupported(): boolean {
  if (!IS_WEB) return true;
  try {
    const nav = globalThis.navigator as
      | (Navigator & { storage?: { getDirectory?: unknown } })
      | undefined;
    return (
      typeof globalThis.window !== 'undefined' &&
      globalThis.window.isSecureContext !== false &&
      typeof Worker !== 'undefined' &&
      typeof WebAssembly !== 'undefined' &&
      typeof nav?.storage?.getDirectory === 'function'
    );
  } catch {
    return false;
  }
}

/**
 * OPFS senkron erişim kollarının bu tarayıcıda gerçekten çalıştığını ölçer.
 * `navigator.storage.getDirectory` bulunsa bile bazı tarayıcılar/gizli modlar
 * `createSyncAccessHandle` çağrısında başarısız olur. Bu ön kontrol sayesinde
 * kullanıcıya yanıltıcı "başka sekme" mesajı yerine doğru mesaj gösterilir.
 */
function probeOpfsAccess(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (typeof Worker === 'undefined') {
      resolve(false);
      return;
    }
    const probeName = `__ayetanla_probe_${Math.random().toString(36).slice(2)}__`;
    const source = `
      self.onmessage = async (event) => {
        const name = event.data;
        let root;
        let access;
        try {
          root = await navigator.storage.getDirectory();
          const handle = await root.getFileHandle(name, { create: true });
          access = await handle.createSyncAccessHandle();
          const closeResult = access.close();
          if (closeResult && typeof closeResult.then === 'function') {
            await closeResult;
          }
          access = undefined;
          await root.removeEntry(name).catch(() => undefined);
          self.postMessage(true);
        } catch (error) {
          if (access) {
            try {
              const closeResult = access.close();
              if (closeResult && typeof closeResult.then === 'function') {
                await closeResult;
              }
            } catch {
              // yok say
            }
          }
          if (root) {
            await root.removeEntry(name).catch(() => undefined);
          }
          self.postMessage(false);
        }
      };
    `;
    let worker: Worker;
    let url: string;
    try {
      url = URL.createObjectURL(new Blob([source], { type: 'application/javascript' }));
      worker = new Worker(url);
    } catch {
      resolve(false);
      return;
    }
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      worker.terminate();
      try {
        URL.revokeObjectURL(url);
      } catch {
        // yok say
      }
      resolve(value);
    };
    timer = setTimeout(() => finish(false), 6_000);
    worker.onmessage = (event) => finish(event.data === true);
    worker.onerror = () => finish(false);
    worker.postMessage(probeName);
  });
}

/** Yerel platformda içerik sürüm işaretini okur. */
async function readNativeMarker(): Promise<string | null> {
  try {
    return await FileSystem.readAsStringAsync(CONTENT_MARKER);
  } catch {
    return null;
  }
}

/** Yerel platformda içerik sürüm işaretini yazar. */
async function writeNativeMarker(version: string): Promise<void> {
  try {
    await FileSystem.writeAsStringAsync(CONTENT_MARKER, version);
  } catch {
    // işaret yazılamazsa sonraki açılışta yeniden denenir
  }
}

/**
 * Web'de içerik veritabanının hazır olup olmadığını veritabanının kendisinden
 * okur. localStorage'a bağımlı değildir; yarım kalmış veya bozuk kopyaları
 * tespit edip yeniden içe aktarılmasını sağlar.
 *
 * - ok: mevcut veritabanı kullanılabilir
 * - reset: silinip yeniden içe aktarılmalı
 * - error: gerçek bir başlatma hatası (veri silinmez)
 */
type WebContentState =
  | { kind: 'ok' }
  | { kind: 'reset' }
  | { kind: 'error'; error: unknown };

async function inspectWebContent(): Promise<WebContentState> {
  let db: Awaited<ReturnType<typeof openDatabaseAsync>> | null = null;
  try {
    db = await openDatabaseAsync(DB_NAME);
    const meta = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'content_version'",
    );
    if (!meta || meta.value !== CONTENT_VERSION) return { kind: 'reset' };
    const lemmas = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM lemmas');
    return (lemmas?.n ?? 0) > 0 ? { kind: 'ok' } : { kind: 'reset' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Yeni/boş veritabanında tablolar yoktur; bozuk kopyalar da silinip
    // yeniden içe aktarılmalı.
    if (/no such table|malformed|not a database|corrupt|disk image/i.test(message)) {
      return { kind: 'reset' };
    }
    // Geçici bir hata olabilir; kullanıcı verisini silme.
    return { kind: 'error', error };
  } finally {
    if (db) {
      try {
        await db.closeAsync();
      } catch {
        // zaten kapanmış olabilir
      }
    }
  }
}

/** Veritabanının başka bir sekme tarafından kilitlendiğini gösteren hatalar. */
const LOCK_HINT = 'Diğer sekmeleri kapatmanız yeterli; ilerlemeniz silinmez.';

function isLockError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  return /NoModificationAllowed|InvalidStateError|The object is in an invalid state|Invalid platform file handle|Invalid VFS state|another tab|Access Handles cannot be created|another open Access Handle|database is locked|kilitli/i.test(
    raw,
  );
}

/** Kullanıcıya gösterilecek anlaşılır hata mesajı üretir. */
function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (/no such table/i.test(raw)) {
    return 'İçerik veritabanı hazırlanamadı. Sayfayı yenileyip tekrar deneyin.';
  }
  if (isLockError(error)) {
    return 'Uygulama başka bir sekmede açık olabilir. Diğer Ayetanla sekmelerini kapatıp bu sayfayı yenileyin; ilerlemeniz silinmez.';
  }
  if (/quota|storage.*full|out of memory|yeterli alan|disk/i.test(raw)) {
    return 'Cihazda yeterli depolama alanı yok. Tarayıcı verilerini temizleyip tekrar deneyin.';
  }
  if (/navigator\.storage|not supported|secure context|güvenli bağlam|Worker/i.test(raw)) {
    return 'Tarayıcınız yerel depolamayı desteklemiyor. Gizli/özel sekmede açmayın; güncel Chrome, Safari (16.4+) veya Firefox kullanın.';
  }
  if (
    /fetch|network|Failed to load|dynamically imported module|wasm|indirilemedi|zaman aşımı|timeout/i.test(
      raw,
    )
  ) {
    return 'İçerik indirilemedi veya hazırlanamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin.';
  }
  return 'Beklenmeyen bir sorun oluştu. Sayfayı yenileyip tekrar deneyin.';
}

/** Uzun sürebilecek bir işlemi zaman aşımına bağlar. */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Web'de yerel veritabanını ve OPFS'te kalan artıkları temizler. Bozuk ya da
 * yarım kalmış bir kopya silinemezse uygulama sonsuz hata döngüsüne girmesin
 * diye tüm adımlar en iyi çaba (best-effort) ile yürütülür.
 */
async function resetWebDatabase(): Promise<void> {
  try {
    await deleteDatabaseAsync(DB_NAME);
  } catch {
    // veritabanı yoksa veya kilitliyse sorun değil
  }
  try {
    const storage = (globalThis.navigator as Navigator & {
      storage?: { getDirectory?: () => Promise<FileSystemDirectoryHandle> };
    }).storage;
    const root = await storage?.getDirectory?.();
    if (root) {
      // Yalnızca bu uygulamanın OPFS klasörünü temizle; aynı origin'deki
      // başka uygulamaların verilerine dokunma.
      for (const name of ['expo-sqlite']) {
        try {
          await root.removeEntry(name, { recursive: true });
        } catch {
          // klasör yoksa veya kilitliyse yok say
        }
      }
    }
  } catch {
    // OPFS erişilemiyorsa yok say
  }
}

function FatalScreen({
  message,
  allowReset = true,
  hint,
}: {
  message?: string;
  allowReset?: boolean;
  hint?: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.boot}>
      <Text style={styles.errorTitle}>Açılış tamamlanamadı</Text>
      <Text style={styles.errorBody}>
        {message || 'Beklenmeyen bir sorun oluştu. Lütfen tekrar deneyin.'}
      </Text>
      {IS_WEB ? (
        <>
          <Pressable onPress={reloadPage} style={styles.retry}>
            <Text style={styles.retryText}>Sayfayı yenile</Text>
          </Pressable>
          {allowReset ? (
            <Pressable
              onPress={async () => {
                await withTimeout(resetWebDatabase(), 8_000, 'Sıfırlama zaman aşımı').catch(
                  () => undefined,
                );
                reloadPage();
              }}
              style={styles.secondaryAction}
            >
              <Text style={styles.secondaryText}>Verileri sıfırla ve yenile</Text>
            </Pressable>
          ) : null}
          {hint ? <Text style={styles.errorHint}>{hint}</Text> : null}
          <Text style={styles.errorHint}>
            Sorun sürerse tarayıcının gizli/özel sekmesini kapatıp normal sekmede açın.
          </Text>
        </>
      ) : (
        <Pressable onPress={reloadPage} style={styles.retry}>
          <Text style={styles.retryText}>Tekrar dene</Text>
        </Pressable>
      )}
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

  componentDidCatch(error: Error) {
    // Teşhis için ham hatayı konsola yaz; kullanıcıya dostça mesaj gösterilir.
    console.error('Ayetanla başlatma hatası:', error);
  }

  render() {
    if (this.state.error) {
      return (
        <FatalScreen
          message={friendlyError(this.state.error)}
          allowReset={!isLockError(this.state.error)}
          hint={isLockError(this.state.error) ? LOCK_HINT : undefined}
        />
      );
    }
    return this.props.children;
  }
}

type GateState = 'loading' | 'ready' | 'error';

/**
 * Paketlenmiş içerik veritabanının sürümünü denetler. Sürüm değiştiyse eski
 * kopyayı siler; böylece yeni içerik ilk açılışta yeniden kopyalanır.
 */
function ContentGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GateState>('loading');
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [allowReset, setAllowReset] = useState(true);
  const [hint, setHint] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!isWebSupported()) {
          if (!cancelled) {
            setMessage(
              'Bu tarayıcı uygulamayı çalıştıramıyor. Güncel Chrome, Edge, Safari (16.4+) veya Firefox kullanın; gizli/özel sekmede açmayın.',
            );
            setAllowReset(false);
            setState('error');
          }
          return;
        }

        if (IS_WEB) {
          const opfsReady = await probeOpfsAccess();
          if (!opfsReady) {
            if (!cancelled) {
              setMessage(
                'Bu tarayıcı/cihaz yerel veritabanını açamıyor. Gizli/özel sekmede açmayın; güncel Chrome, Edge, Safari (16.4+) veya Firefox kullanın. Depolama alanınızın dolu olmadığından emin olun.',
              );
              setAllowReset(false);
              setState('error');
            }
            return;
          }

          const inspection = await withTimeout(
            inspectWebContent(),
            30_000,
            'İçerik veritabanı denetimi zaman aşımına uğradı.',
          );
          if (inspection.kind === 'error') {
            throw inspection.error;
          }
          if (inspection.kind === 'reset') {
            // Eski/bozuk kopyadan kullanıcı ilerlemesini kurtarmayı dene.
            await backupUserData(DB_NAME);
            try {
              await deleteDatabaseAsync(DB_NAME);
            } catch {
              // veritabanı henüz yoksa sorun değil
            }
          }
        } else {
          const installed = await readNativeMarker();
          if (installed !== CONTENT_VERSION) {
            await backupUserData(DB_NAME);
            try {
              await deleteDatabaseAsync(DB_NAME);
            } catch {
              // veritabanı henüz yoksa sorun değil
            }
            await writeNativeMarker(CONTENT_VERSION);
          }
        }

        // "Suffa" adıyla kaydedilmiş ilerlemeyi yeni veritabanına taşı (web'de
        // aynı origin'de kalan eski dosya). Yerelde dosyanın varlığına
        // açmadan bakılır.
        await migrateLegacyDatabase(
          IS_WEB
            ? undefined
            : async () => {
                const info = await FileSystem.getInfoAsync(
                  `${FileSystem.documentDirectory}SQLite/${LEGACY_DB_NAME}`,
                );
                return info.exists;
              },
        );

        if (!cancelled) setState('ready');
      } catch (error) {
        console.error('Ayetanla içerik denetimi hatası:', error);
        if (!cancelled) {
          const lock = isLockError(error);
          setMessage(friendlyError(error));
          setAllowReset(!lock);
          setHint(lock ? LOCK_HINT : undefined);
          setState('error');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === 'error')
    return <FatalScreen message={message} allowReset={allowReset} hint={hint} />;
  if (state === 'loading') return <BootScreen />;
  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <ThemedRoot />
    </ThemeProvider>
  );
}

/**
 * Durum çubuğu simgeleri ve Android'in üç düğmeli gezinme çubuğu (geri, ana
 * ekran, son uygulamalar) temanın tersi renkte olur. Gezinme çubuğu ayrıca
 * ayarlanmazsa gündüz temasında beyaz zeminde beyaz kalıyordu.
 */
function ThemedSystemBars() {
  const { scheme } = useTheme();
  const style = scheme === 'dark' ? 'light' : 'dark';
  return (
    <>
      <StatusBar style={style} />
      {Platform.OS === 'android' ? <NavigationBar style={style} /> : null}
    </>
  );
}

function ThemedRoot() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_400Regular_Italic,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_700Bold_Italic,
    Inter_800ExtraBold,
    Montserrat_800ExtraBold,
  });

  // Yazı tipleri yüklenemezse sistem yazı tipiyle devam edilir.
  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider>
        <ThemedSystemBars />
        <BootScreen />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemedSystemBars />
      <ErrorBoundary>
        <ContentGate>
          <Suspense fallback={<BootScreen />}>
            <SQLiteProvider
              databaseName={DB_NAME}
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

  useEffect(() => {
    if (!IS_WEB) return;
    try {
      const doc = (globalThis as { document?: { documentElement?: { lang?: string } } }).document;
      if (doc?.documentElement) {
        doc.documentElement.lang = settings.lang;
      }
    } catch {
      // tarayıcı dışında yok say
    }
  }, [settings.lang]);

  const script = useAppliedArabicScript(settings.arabicScript);
  if (!script) return <BootScreen />;

  return (
    <I18nProvider lang={settings.lang}>
      <ArabicScriptProvider value={script}>
        <AppNavigator />
      </ArabicScriptProvider>
    </I18nProvider>
  );
}

/**
 * Seçilen Kur'an yazısını veritabanına uygular (Abay ise önce yazı tipini
 * yükler). Hazır olana dek null döner; sonraki değişikliklerde eski içerik
 * gösterilmeye devam eder, hazır olunca `version` artar.
 */
function useAppliedArabicScript(wanted: ArabicScript) {
  const db = useSQLiteContext();
  const [applied, setApplied] = useState<{ script: ArabicScript; version: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const apply = async (script: ArabicScript) => {
      if (script === 'abay') await loadFontAsync({ [ABAY_FONT]: ABAY_FONT_SOURCE });
      await applyArabicScript(db, script);
      if (alive) setApplied((prev) => ({ script, version: (prev?.version ?? 0) + 1 }));
    };
    apply(wanted).catch(async (error) => {
      console.error('Kur\'an yazısı uygulanamadı:', error);
      try {
        await apply('uthmani');
      } catch {
        if (alive) setApplied((prev) => ({ script: 'uthmani', version: (prev?.version ?? 0) + 1 }));
      }
    });
    return () => {
      alive = false;
    };
  }, [db, wanted]);

  return applied;
}

function AppNavigator() {
  const { scheme, colors } = useTheme();
  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.bg,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [scheme, colors]);
  return (
    <NavigationThemeProvider value={navigationTheme}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="deck" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="words" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="context" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="roots" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="functions" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="familiar" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="intro" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="review" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="day-done" options={{ animation: 'fade' }} />
        <Stack.Screen name="quiz" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </NavigationThemeProvider>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    boot: {
      flex: 1,
      backgroundColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    bootBrand: {
      fontSize: 40,
      fontFamily: fonts.display,
      color: colors.primary,
      letterSpacing: -1,
    },
    bootTagline: {
      marginTop: spacing.xs,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
    },
    bootText: {
      marginTop: spacing.md,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    bootHint: {
      marginTop: spacing.sm,
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
      opacity: 0.7,
    },
    errorTitle: {
      fontSize: 20,
      fontFamily: fonts.display,
      color: colors.danger,
      textAlign: 'center',
    },
    errorBody: {
      marginTop: spacing.sm,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
    },
    errorHint: {
      marginTop: spacing.md,
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
      opacity: 0.7,
    },
    retry: {
      marginTop: spacing.lg,
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: spacing.xl,
    },
    retryText: {
      color: colors.onPrimary,
      fontFamily: fonts.bold,
    },
    secondaryAction: {
      marginTop: spacing.sm,
      paddingVertical: 10,
      paddingHorizontal: spacing.lg,
    },
    secondaryText: {
      color: colors.primary,
      fontFamily: fonts.semibold,
      fontSize: 12,
    },
  }),
);
