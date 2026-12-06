import React, { createContext, useContext, useMemo } from 'react';
import type { TextStyle } from 'react-native';
import type { ArabicScript } from './db';

/** Abay hattı (Muhammet Abay; Diyanet Kur'an Platformu'ndan "Kur'an-ı Kerim Abay.ttf"). */
export const ABAY_FONT = 'KuranKerimAbay';
export const ABAY_FONT_SOURCE = require('../assets/fonts/KuranKerimFontAbay.ttf');

type ArabicScriptValue = {
  script: ArabicScript;
  /** Yazı her değiştiğinde artar; veri yükleyen ekranlar bununla yeniden kurulur. */
  version: number;
};

const ArabicScriptContext = createContext<ArabicScriptValue>({ script: 'uthmani', version: 0 });

export function ArabicScriptProvider({ value, children }: { value: ArabicScriptValue; children: React.ReactNode }) {
  return <ArabicScriptContext.Provider value={value}>{children}</ArabicScriptContext.Provider>;
}

export function useArabicScript(): ArabicScriptValue {
  return useContext(ArabicScriptContext);
}

const ABAY_STYLE: TextStyle = { fontFamily: ABAY_FONT };
const ARABIC_CHARS = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/**
 * Arapça metin için yazı tipi stili: Abay seçiliyse Abay hattı, değilse
 * cihazın yazı tipi (null). `sample` verilirse yalnızca Arapça içeriyorsa
 * uygulanır (hem Türkçe hem Arapça seçenek gösteren düğmeler için).
 */
export function useArabicFont(sample?: string | null): TextStyle | null {
  const { script } = useArabicScript();
  return useMemo(() => {
    if (script !== 'abay') return null;
    if (sample !== undefined && !(sample && ARABIC_CHARS.test(sample))) return null;
    return ABAY_STYLE;
  }, [script, sample]);
}

/** Bir metin Arapça harf içeriyor mu? */
export function hasArabic(text: string | null | undefined): boolean {
  return !!text && ARABIC_CHARS.test(text);
}

/** Abay seçiliyken Arapça metne uygulanacak stil (hook dışında, liste öğeleri için). */
export function arabicFontStyle(script: ArabicScript, text?: string | null): TextStyle | null {
  if (script !== 'abay') return null;
  if (text !== undefined && !hasArabic(text)) return null;
  return ABAY_STYLE;
}
