/**
 * Uygulamanın renkleri: mavi ana renk, sıcak sarı vurgu, çok açık mavi zemin.
 * Doğru cevap yeşildir; ana renkle aynı olsa "seçildi" ile karışırdı.
 *
 * Bu dosya React Native'e bağımlı değildir; yazı/zemin kontrastları
 * `tests/palette.test.mjs` ile denetlenir (WCAG AA, en az 4,5).
 * Aynı renkler şuralarda da geçer: `app.json` (açılış ekranı, simge zemini),
 * `scripts/prepare-web.mjs`, `scripts/render-icons.swift`, `public/privacy.html`.
 */
export const lightColors = {
  bg: '#F5F8FF',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF2FC',
  primary: '#2563EB',
  primarySoft: '#EAF1FF',
  /** Ana renk zemin üzerindeki yazı/simge */
  onPrimary: '#FFFFFF',
  /** Sıcak sarı: âyet numarası gibi küçük vurgular */
  accent: '#8A5200',
  accentSoft: '#F3F7FF',
  /** Logonun ve simgelerin arkasındaki mavi ışıltı */
  glow: '#D6E4FF',
  /** İkincil simge ve düğme yazıları */
  line: '#44557A',
  text: '#14213D',
  textMuted: '#566381',
  border: '#D9E2F4',
  danger: '#B3261E',
  /** Açık kırmızı zemin üzerindeki koyu kırmızı yazı */
  dangerStrong: '#9B2C2C',
  dangerSoft: '#FDE9E7',
  dangerBorder: '#F2C9C5',
  success: '#1B7A3D',
  successSoft: '#E6F6EA',
  successBorder: '#A9D9B8',
  warning: '#8A5200',
  warningSoft: '#FFEFC7',
  warningBorder: '#F0D596',
  info: '#1F4E79',
  infoSoft: '#E1ECF7',
  /** Kapalı anahtar topuzu */
  switchThumb: '#F4F4F5',
  /** Kart üstündeki yarı saydam beyaz düğme zemini */
  frost: 'rgba(255,255,255,0.7)',
  /** Alttan açılan pencerelerin arkasındaki karartma */
  overlay: 'rgba(14,21,38,0.46)',
  white: '#FFFFFF',
};

export type Palette = typeof lightColors;

/** Gece modu: lacivert zemin; mavi, sarı ve yeşil okunacak kadar açılır. */
export const darkColors: Palette = {
  bg: '#0E1526',
  surface: '#18223A',
  surfaceAlt: '#202C49',
  primary: '#7FAAFF',
  primarySoft: '#213257',
  onPrimary: '#0B1A3A',
  accent: '#FFCB57',
  accentSoft: '#1A2744',
  glow: '#2A4276',
  line: '#B4C1DD',
  text: '#EDF2FF',
  textMuted: '#A3B1CF',
  border: '#2A3858',
  danger: '#F2867C',
  dangerStrong: '#FFA79E',
  dangerSoft: '#43222A',
  dangerBorder: '#713A42',
  success: '#6FDB8B',
  successSoft: '#17382A',
  successBorder: '#2F6B4A',
  warning: '#FFCB57',
  warningSoft: '#3B2F14',
  warningBorder: '#624E1F',
  info: '#9CC3EA',
  infoSoft: '#1C2A3A',
  switchThumb: '#CBD3E4',
  frost: 'rgba(255,255,255,0.08)',
  overlay: 'rgba(0,0,0,0.62)',
  white: '#FFFFFF',
};
