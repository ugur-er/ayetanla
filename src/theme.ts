/**
 * Renkler: beyaz zemin, siyaha yakın yazı, pastel yeşil vurgu ve ince sıcak
 * gri-kahve çizgiler (onarıcı bakım kremi ambalajındaki gibi).
 */
export const colors = {
  bg: '#F6F6F3',
  surface: '#FFFFFF',
  surfaceAlt: '#F9F9F6',
  primary: '#3C7A36',
  primarySoft: '#E3F1DC',
  /** Ambalajdaki "Centella asiatica" yeşili / logonun arkasındaki ışıltı */
  accent: '#7FBF6E',
  accentSoft: '#EEF6EA',
  /** Ambalajdaki tablo çizgileri */
  line: '#6E655C',
  text: '#1B1B1B',
  textMuted: '#6B675F',
  border: '#DCD8D1',
  danger: '#B3261E',
  success: '#3C7A36',
  white: '#FFFFFF',
};

/**
 * Yazı tipleri: gövde metni IBM Plex Mono (ambalajdaki eşaralıklı yazı),
 * büyük başlıklar Montserrat ExtraBold (CICATRIS logosundaki ağır geometrik
 * yazı). Özel yazı tiplerinde `fontWeight` yerine doğrudan bu aileler kullanılır;
 * aksi halde Android kalınlığı yok sayar, web ise ikinci kez kalınlaştırır.
 */
export const fonts = {
  regular: 'IBMPlexMono_400Regular',
  medium: 'IBMPlexMono_500Medium',
  semibold: 'IBMPlexMono_600SemiBold',
  bold: 'IBMPlexMono_700Bold',
  italic: 'IBMPlexMono_400Regular_Italic',
  boldItalic: 'IBMPlexMono_700Bold_Italic',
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
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  pill: 999,
};

export const arabic = {
  fontSize: 34,
  lineHeight: 62,
};
