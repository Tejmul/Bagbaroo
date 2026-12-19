export type MaskKind = 'phone' | 'email' | 'link' | 'handle';
export interface Masked {
  text: string;
  kinds: MaskKind[];
}

const HIDDEN = '[hidden]';
const TLD = 'com|in|net|org|io|co|me|app|info|biz|travel|tours|online|site|xyz|link|id|uk|us|ae|sg|th|lk|np';
const DOT = '\\s?(?:\\(dot\\)|\\[dot\\]|\\sdot\\s)\\s?';
const EMAIL = new RegExp(
  `[\\w.+-]+\\s?(?:@|\\(at\\)|\\[at\\])\\s?[\\w-]+(?:(?:\\s?\\.\\s?|${DOT})[a-z]{2,})+` +
    // With a plain "at", only what can be nothing but an address: "sunset at Baga. Day 2" is ordinary text.
    `|[\\w.+-]+\\s+at\\s+[\\w-]+(?:(?:${DOT}[a-z]{2,})+|\\s?\\.\\s?com\\b|(?:\\.[\\w-]+)*\\.(?:${TLD})\\b)`,
  'gi',
);
const LINK = new RegExp(
  `(?:https?:\\/\\/|www\\.)\\S+|\\b[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.(?:${TLD})\\b(?:\\/\\S*)?`,
  'gi',
);
const HANDLE =
  /(?<![\w@])@[a-z0-9_][\w.]{2,}|\b(?:insta(?:gram)?|telegram|snap(?:chat)?|skype|wechat|facebook|fb|ig)\s*(?:id|handle)?\s*[:=-]\s*[\w.@-]{3,}/gi;
// Eight or more digits with ordinary separators between them.
const DIGITS = /\+?\p{Nd}(?:[\s().\-/·•_]{0,3}\p{Nd}){7,}/gu;
const DATE = /^(?:\d{4}[-/. ]\d{1,2}[-/. ]\d{1,2}|\d{1,2}[-/. ]\d{1,2}[-/. ]\d{4})$/;
const NUMBER_WORD =
  '(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple|shunya|ek|do|teen|char|paanch|panch|chhe|saat|aath|nau)';
const SPOKEN = new RegExp(`\\b${NUMBER_WORD}(?:[\\s,.-]+${NUMBER_WORD}){6,}\\b`, 'gi');

/**
 * Hides contact details in text that crosses between user and vendor.
 * A deterrent, not a lock (ARCHITECTURE.md 7): the admin is alerted whenever it fires.
 */
export function maskContacts(input: string): Masked {
  const kinds = new Set<MaskKind>();
  // Fold full-width characters and drop invisible ones, both easy ways around a pattern.
  let text = input.normalize('NFKC').replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, '');
  const hide = (pattern: RegExp, kind: MaskKind, keep?: (match: string) => boolean) => {
    text = text.replace(pattern, (match) => {
      if (keep?.(match)) return match;
      kinds.add(kind);
      return HIDDEN;
    });
  };
  hide(EMAIL, 'email');
  hide(LINK, 'link');
  hide(HANDLE, 'handle');
  hide(DIGITS, 'phone', (m) => DATE.test(m.trim()));
  hide(SPOKEN, 'phone');
  return { text: kinds.size ? text : input, kinds: [...kinds] };
}
