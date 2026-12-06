import { Platform } from 'react-native';

/** Her zaman en son yayınlanan APK'yı indirir (GitHub Releases). */
export const ANDROID_APK_URL = 'https://github.com/ugur-er/ayetanla/releases/latest/download/ayetanla.apk';

/**
 * Ayarlar'daki Android kartının nasıl görüneceğini belirler.
 * - hidden: native uygulama (zaten kurulu)
 * - ios: iPhone/iPad tarayıcısı (APK kurulamaz)
 * - download: diğer tarayıcılar
 */
export function apkDownloadMode(): 'hidden' | 'ios' | 'download' {
  if (Platform.OS !== 'web') return 'hidden';
  try {
    const nav = globalThis.navigator as (Navigator & { maxTouchPoints?: number }) | undefined;
    const ua = nav?.userAgent ?? '';
    // iPadOS 13+ kendini masaüstü Safari (Macintosh) olarak tanıtır.
    const iPadDesktop = /Macintosh/.test(ua) && (nav?.maxTouchPoints ?? 0) > 1;
    if (/iPhone|iPad|iPod/.test(ua) || iPadDesktop) return 'ios';
  } catch {
    // tarayıcı bilgisi okunamazsa indirmeyi göster
  }
  return 'download';
}
