import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { darkColors, lightColors, type Palette } from './palette';

export { darkColors, lightColors, type Palette };

export type ThemeMode = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

const MODE_KEY = 'ayetanla-theme';
const MODE_FILE = `${FileSystem.documentDirectory ?? ''}theme-mode.txt`;

function isMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Web'de tercih ilk karede okunur ki açılışta yanlış renk yanıp sönmesin. */
function readWebMode(): ThemeMode | null {
  if (Platform.OS !== 'web') return null;
  try {
    const value = globalThis.localStorage?.getItem(MODE_KEY);
    return isMode(value) ? value : null;
  } catch {
    return null;
  }
}

async function readStoredMode(): Promise<ThemeMode | null> {
  if (Platform.OS === 'web') return readWebMode();
  try {
    const value = (await FileSystem.readAsStringAsync(MODE_FILE)).trim();
    return isMode(value) ? value : null;
  } catch {
    return null;
  }
}

async function writeStoredMode(mode: ThemeMode): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(MODE_KEY, mode);
    else await FileSystem.writeAsStringAsync(MODE_FILE, mode);
  } catch {
    // kaydedilemezse tercih yalnızca bu oturumda geçerli olur
  }
}

type ThemeValue = {
  mode: ThemeMode;
  scheme: ColorScheme;
  colors: Palette;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeValue>({
  mode: 'system',
  scheme: 'light',
  colors: lightColors,
  setMode: () => undefined,
});

/**
 * Görünüm tercihini (sistem / açık / koyu) tutar. Tercih veritabanında değil
 * küçük bir dosyada (web'de localStorage) saklanır; böylece veritabanı
 * açılmadan önceki yükleme ekranı da doğru renkte görünür.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(() => readWebMode() ?? 'system');

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let alive = true;
    void readStoredMode().then((stored) => {
      if (alive && stored) setModeState(stored);
    });
    return () => {
      alive = false;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    void writeStoredMode(next);
  }, []);

  const scheme: ColorScheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const colors = scheme === 'dark' ? darkColors : lightColors;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    // Kaydırma çubukları, form öğeleri ve sayfa zemini de temaya uysun.
    const root = document.documentElement;
    root.style.colorScheme = scheme;
    root.style.backgroundColor = colors.bg;
    document.body.style.backgroundColor = colors.bg;
    const app = document.getElementById('root');
    if (app) app.style.backgroundColor = colors.bg;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = colors.bg;
  }, [scheme, colors]);

  const value = useMemo(() => ({ mode, scheme, colors, setMode }), [mode, scheme, colors, setMode]);
  return React.createElement(ThemeContext.Provider, { value }, children);
}

/** Etkin renk paleti. */
export function useColors(): Palette {
  return useContext(ThemeContext).colors;
}

/** Görünüm tercihi ve etkin renk şeması. */
export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}

/**
 * Temaya bağlı stil kancası üretir. Stiller her palet için bir kez oluşturulur:
 * `const useStyles = makeStyles((colors) => StyleSheet.create({ ... }))`.
 */
export function makeStyles<T>(factory: (colors: Palette) => T): () => T {
  const cache = new Map<Palette, T>();
  return function useStyles() {
    const colors = useColors();
    let styles = cache.get(colors);
    if (!styles) {
      styles = factory(colors);
      cache.set(colors, styles);
    }
    return styles;
  };
}

/**
 * Yazı tipleri: gövde metni Inter (sade, okunaklı), logo ve büyük başlıklar
 * Montserrat ExtraBold. Özel yazı tiplerinde `fontWeight` yerine doğrudan bu
 * aileler kullanılır; aksi halde Android kalınlığı yok sayar, web ise ikinci
 * kez kalınlaştırır. (Arapça metin bunun dışındadır: Abay hattında kalınlık
 * `fontWeight` ile verilir.)
 */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  heavy: 'Inter_800ExtraBold',
  italic: 'Inter_400Regular_Italic',
  boldItalic: 'Inter_700Bold_Italic',
  display: 'Montserrat_800ExtraBold',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
};

export const arabic = {
  fontSize: 34,
  lineHeight: 62,
};
