/**
 * Arabic-aware normalisation used for search, autocomplete and tag matching.
 * Stored text is never modified — normalisation applies to both sides of a
 * comparison only (plan §4.2 and §7.1).
 */

const TASHKEEL_AND_QURAN_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ALEF_VARIANTS = /[أإآٱ]/g;
const ALEF_MAQSURA = /ى/g;
const HAMZA_ON_YA = /ئ/g;
const HAMZA_ON_WAW = /ؤ/g;
const TA_MARBUTA = /ة/g;

export function normalizeForSearch(input: string): string {
  return input
    .normalize('NFKC')
    .replace(TATWEEL, '')
    .replace(TASHKEEL_AND_QURAN_MARKS, '')
    .replace(ALEF_VARIANTS, 'ا')
    .replace(ALEF_MAQSURA, 'ي')
    .replace(HAMZA_ON_YA, 'ي')
    .replace(HAMZA_ON_WAW, 'و')
    .replace(TA_MARBUTA, 'ه')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when `needle` occurs in `haystack`, ignoring Arabic spelling variants. */
export function matchesSearch(haystack: string, needle: string): boolean {
  const normalizedNeedle = normalizeForSearch(needle);
  if (!normalizedNeedle) return true;
  return normalizeForSearch(haystack).includes(normalizedNeedle);
}
