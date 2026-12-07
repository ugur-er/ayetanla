#!/usr/bin/env node
// Yayın öncesi içerik ve metin denetimi.
//
//   node scripts/check-content.mjs
//
// assets/db/content.db'nin bütünlüğünü (sayılar, kimlikler, meal vurguları,
// örnek âyetler) ve arayüz metinlerinin TR/EN eşliğini denetler. Hata varsa
// 1 ile çıkar. Uyarılar çıkışı bozmaz.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(join(root, 'assets/db/content.db'), { readOnly: true });

const errors = [];
const warnings = [];
const passed = [];
const all = (sql, ...args) => db.prepare(sql).all(...args);
const one = (sql, ...args) => db.prepare(sql).get(...args);
const scalar = (sql, ...args) => Object.values(one(sql, ...args) ?? {})[0];

function check(name, problems, { warn = false, show = 5 } = {}) {
  if (problems.length === 0) {
    passed.push(name);
    return;
  }
  const lines = problems.slice(0, show).map((p) => `      ${typeof p === 'string' ? p : JSON.stringify(p)}`);
  const more = problems.length > show ? `\n      … +${problems.length - show}` : '';
  (warn ? warnings : errors).push(`${name}: ${problems.length}\n${lines.join('\n')}${more}`);
}

// --- Sayılar ve meta -------------------------------------------------------
const meta = Object.fromEntries(all('SELECT key, value FROM meta').map((r) => [r.key, r.value]));
const appVersion = /CONTENT_VERSION = '([^']+)'/.exec(readFileSync(join(root, 'src/content-version.ts'), 'utf8'))?.[1];
check('meta.content_version = src/content-version.ts', meta.content_version === appVersion ? [] : [`db=${meta.content_version} app=${appVersion}`]);
const counts = [];
for (const table of ['lemmas', 'verses', 'words', 'surahs', 'roots']) {
  const n = scalar(`SELECT count(*) FROM ${table}`);
  if (String(n) !== meta[table]) counts.push(`${table}: tablo=${n} meta=${meta[table]}`);
}
check('meta sayıları tablolarla aynı', counts);
check('6236 âyet, 114 sûre', [
  ...(scalar('SELECT count(*) FROM verses') === 6236 ? [] : ['âyet sayısı']),
  ...(scalar('SELECT count(*) FROM surahs') === 114 ? [] : ['sûre sayısı']),
  ...(scalar('SELECT sum(verses_count) FROM surahs') === 6236 ? [] : ['sûrelerin âyet toplamı']),
]);
check(
  'her sûrenin âyetleri 1..n tam',
  all(`SELECT s.number, s.verses_count, count(v.key) AS n, min(v.ayah) AS lo, max(v.ayah) AS hi
         FROM surahs s LEFT JOIN verses v ON v.surah = s.number GROUP BY s.number
        HAVING n != s.verses_count OR lo != 1 OR hi != s.verses_count`),
);

// --- Âyet metinleri ve mealler --------------------------------------------
check(
  'her âyette Osmanî metin, Diyanet metni, TR ve EN meal var',
  all(`SELECT key FROM verses WHERE coalesce(trim(text_uthmani),'')='' OR coalesce(trim(text_diyanet),'')=''
          OR coalesce(trim(meal_tr),'')='' OR coalesce(trim(meal_en),'')=''`).map((r) => r.key),
);
const badChars = [];
for (const v of all('SELECT key, text_uthmani, text_diyanet, meal_tr, meal_en FROM verses')) {
  for (const [field, text] of Object.entries(v)) {
    if (field === 'key') continue;
    if (/�/.test(text)) badChars.push(`${v.key} ${field}: bozuk karakter (U+FFFD)`);
    if (field.startsWith('text') && /[A-Za-z]/.test(text)) badChars.push(`${v.key} ${field}: Arapça metinde Latin harf`);
    if (field.startsWith('meal') && /[؀-ۿ]{3,}/.test(text)) badChars.push(`${v.key} ${field}: mealde Arapça kelime`);
    if (/<[a-z/][^>]*>/i.test(text)) badChars.push(`${v.key} ${field}: HTML etiketi`);
  }
}
check('metinlerde bozuk karakter / etiket yok', badChars);

// --- Lemmalar ve kademeler -------------------------------------------------
const ranks = all('SELECT rank FROM lemmas ORDER BY rank').map((r) => r.rank);
check('lemma sıraları 1..3833 kesintisiz', ranks.every((r, i) => r === i + 1) ? [] : ['sıra boşluğu ya da tekrar var']);
check(
  'her lemmanın Arapçası ve TR ya da EN anlamı var',
  all(`SELECT id, rank FROM lemmas WHERE coalesce(trim(arabic),'')=''
          OR (coalesce(trim(meaning_tr),'')='' AND coalesce(trim(meaning_en),'')='')`),
);
check(
  'ilk 1.500 kelimenin Türkçe anlamı var',
  all(`SELECT rank, arabic, meaning_en FROM lemmas WHERE rank <= 1500 AND coalesce(trim(meaning_tr),'')=''`),
  { warn: true },
);
const stageWords = [100, 500, 1500, 3833].map((s) => scalar('SELECT count(*) FROM lemmas WHERE rank <= ?', s));
check('kademeler 100 / 500 / 1.500 / 3.833 kelime', stageWords.join() === '100,500,1500,3833' ? [] : [stageWords.join()]);
const noVerse = (fn) =>
  all(`SELECT l.rank, l.arabic, l.meaning_tr FROM lemmas l
        WHERE l.is_function = ? AND NOT EXISTS (SELECT 1 FROM words w WHERE w.lemma_id = l.id)`, fn);
// Kart olabilen kelimenin örnek âyeti yoksa kartta âyet görünmez, Bağlam turuna giremez.
check('kart olabilen her kelimenin örnek âyeti var', noVerse(0));
// Edat/zamir kart olmaz; ama Oku ekranında bağımsız zamire dokununca anlamı açılmaz.
check('her edat/zamirin kelime satırı var', noVerse(1), { warn: true });
check(
  'kelime görevleri yalnızca var olan lemmaları gösteriyor',
  all(`SELECT DISTINCT lemma_id FROM words WHERE lemma_id IS NOT NULL
          AND lemma_id NOT IN (SELECT id FROM lemmas)`).map((r) => r.lemma_id),
);

// --- Kelimeler ------------------------------------------------------------
check(
  'kelimeler var olan âyetlere bağlı',
  all('SELECT DISTINCT verse_key FROM words WHERE verse_key NOT IN (SELECT key FROM verses)').map((r) => r.verse_key),
);
check(
  'her âyetin kelime sırası 1..n kesintisiz',
  all(`SELECT verse_key, count(*) AS n, min(position) AS lo, max(position) AS hi, count(DISTINCT position) AS d
         FROM words GROUP BY verse_key HAVING lo != 1 OR hi != n OR d != n`),
);
check(
  'her âyette en az bir kelime var',
  all('SELECT key FROM verses WHERE key NOT IN (SELECT DISTINCT verse_key FROM words)').map((r) => r.key),
);
check(
  'kelime-kelime anlamlar dolu (TR ya da EN)',
  all(`SELECT verse_key, position FROM words WHERE coalesce(trim(gloss_tr),'')='' AND coalesce(trim(gloss_en),'')=''`),
  { warn: true },
);

// --- Meal vurguları -------------------------------------------------------
const spans = [];
const overlaps = [];
const meals = new Map(all('SELECT key, meal_tr, meal_en FROM verses').map((v) => [v.key, v]));
const byVerse = new Map();
let hlCount = { tr: 0, en: 0 };
for (const w of all('SELECT verse_key, position, hl_tr, hl_en FROM words WHERE hl_tr IS NOT NULL OR hl_en IS NOT NULL')) {
  for (const lang of ['tr', 'en']) {
    const value = w[`hl_${lang}`];
    if (!value) continue;
    hlCount[lang] += 1;
    const meal = meals.get(w.verse_key)?.[`meal_${lang}`] ?? '';
    const [start, end] = value.split(',').map(Number);
    const where = `${w.verse_key}#${w.position} ${lang} ${value}`;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > meal.length) {
      spans.push(`${where}: meal dışında`);
      continue;
    }
    // Vurgu kelimenin başında başlamalı (ek kısmı vurgunun dışında kalabilir).
    const before = meal[start - 1];
    if (before && /[\p{L}\p{N}]/u.test(before)) {
      spans.push(`${where}: kelime ortasında başlıyor «${meal.slice(Math.max(0, start - 6), end)}»`);
    }
    const key = `${w.verse_key}|${lang}`;
    const list = byVerse.get(key) ?? [];
    for (const other of list) {
      if (start < other.end && other.start < end) overlaps.push(`${where} ↔ #${other.position}`);
    }
    list.push({ start, end, position: w.position });
    byVerse.set(key, list);
  }
}
check('meal vurguları meal sınırları içinde ve kelime başında', spans);
check('aynı âyette iki kelimenin vurgusu çakışmıyor', overlaps);
const lemmaWords = scalar('SELECT count(*) FROM words WHERE lemma_id IS NOT NULL');
const hlRate = (n) => `${((100 * n) / lemmaWords).toFixed(1)}%`;

// --- Edat görevleri ---------------------------------------------------------
// Önek edatlar (وَ، بِ، لِ، فَ) kelimenin içinde geçer; kelime satırının lemması
// gövdeye aittir. Bu yüzden yalnızca âyet ve kelime konumu denetlenir.
check(
  'edat görevleri var olan âyet ve kelimeyi gösteriyor',
  all(`SELECT f.lemma_id, f.verse_key, f.position FROM function_senses f
        WHERE NOT EXISTS (SELECT 1 FROM words w WHERE w.verse_key = f.verse_key AND w.position = f.position)
           OR f.lemma_id NOT IN (SELECT id FROM lemmas)`),
);
check(
  'edat olarak işaretli her lemmanın TR ve EN görev örneği var',
  all(`SELECT l.rank, l.arabic,
              (SELECT count(*) FROM function_senses f WHERE f.lemma_id = l.id AND f.lang='tr') AS tr,
              (SELECT count(*) FROM function_senses f WHERE f.lemma_id = l.id AND f.lang='en') AS en
         FROM lemmas l WHERE l.is_function = 1 AND (tr = 0 OR en = 0)`),
  { warn: true },
);

// --- Arayüz metinleri ------------------------------------------------------
const i18n = readFileSync(join(root, 'src/i18n.tsx'), 'utf8');
const block = (name, nextMarker) => {
  const start = i18n.indexOf(`const ${name}: Dict = {`);
  const end = i18n.indexOf(nextMarker, start + 1);
  return i18n.slice(start, end);
};
const keysOf = (text) => new Set([...text.matchAll(/^\s{2}([a-z0-9_]+):/gm)].map((m) => m[1]));
const trKeys = keysOf(block('tr', 'const en: Dict'));
const enKeys = keysOf(block('en', 'const dicts'));
check('her TR metninin EN karşılığı var', [...trKeys].filter((k) => !enKeys.has(k)));
check('her EN metninin TR karşılığı var', [...enKeys].filter((k) => !trKeys.has(k)));

const sourceFiles = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(tsx?|mjs)$/.test(name) && !path.endsWith('i18n.tsx')) sourceFiles.push(path);
  }
};
walk(join(root, 'src'));
const missing = new Set();
for (const file of sourceFiles) {
  for (const m of readFileSync(file, 'utf8').matchAll(/\bt\(\s*'([a-z0-9_]+)'/g)) {
    if (!trKeys.has(m[1]) || !enKeys.has(m[1])) missing.add(`${m[1]} (${file.slice(root.length + 1)})`);
  }
}
check("koddaki her t('…') anahtarı sözlükte var", [...missing]);

// --- Rapor ----------------------------------------------------------------
console.log(`content.db ${meta.content_version} · ${meta.lemmas} lemma · ${meta.verses} âyet · ${meta.words} kelime`);
console.log(`meal vurgusu: TR ${hlCount.tr} (${hlRate(hlCount.tr)}), EN ${hlCount.en} (${hlRate(hlCount.en)}) lemmalı kelimede\n`);
for (const name of passed) console.log(`  ✓ ${name}`);
for (const w of warnings) console.log(`  ⚠ ${w}`);
for (const e of errors) console.log(`  ✗ ${e}`);
console.log(`\n${passed.length} geçti, ${warnings.length} uyarı, ${errors.length} hata`);
process.exit(errors.length ? 1 : 0);
