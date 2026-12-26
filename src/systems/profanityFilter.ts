import type { UsernameValidationResult } from '../types/game';

const MIN_LENGTH = 3;
const MAX_LENGTH = 16;

const ALLOWED_USERNAME_REGEX = /^[a-zA-ZçğıöşüÇĞİÖŞÜ0-9 _-]+$/;
const HAS_LETTER_REGEX = /[a-zA-ZçğıöşüÇĞİÖŞÜ]/;

const URL_DOMAIN_PATTERNS: RegExp[] = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b[a-z0-9-]+\.(com|net|org|io|gg|tr|tv|xyz|app|co|me|info|biz|ru|de|uk)\b/i,
  /\b(http|https|www|discordgg|tinyurl|bitly)\b/i,
];

const IMPERSONATION_TERMS = [
  'admin',
  'administrator',
  'moderator',
  'yetkili',
  'sistem',
  'kilpayi',
  'yonetici',
  'destek',
  'kurucu',
  'gelistirici',
  'official',
  'resmi',
  'staff',
  'support',
];

/**
 * Normal benign Turkish words (Turkish-lowercased BEFORE diacritic folding)
 * so dotless 'ı' words like 'sıkı' or 'asık' never trigger folded 'sik'/'asik'.
 */
const BENIGN_TURKISH_EXACT = new Set([
  'kalem',
  'kasa',
  'sıkı',
  'asık',
  'kısık',
  'sık',
  'klasik',
  'şaka',
  'amca',
  'emek',
  'makas',
  'paket',
  'usta',
  'atölye',
  'sicim',
  'kupa',
  'saat',
  'masa',
  'kutu',
  'ışık',
  'şık',
  'kesik',
  'eksik',
  'kaşık',
  'bıçak',
  'tamam',
  'akşam',
  'yaşam',
  'zaman',
  'adam',
  'kumaş',
  'hamam',
  'camcı',
  'pazar',
  'şeker',
  'bambu',
  'düğme',
  'kuşak',
  'keşik',
  'esik',
  'eşik',
  'bisiklet',
  'psikoloji',
  'fisik',
  'marmara',
  'lamba',
  'kamyon',
]);

/**
 * Long / unambiguous terms safe for substring matching on folded/stripped text.
 */
const SUBSTRING_PROFANITY = [
  'amk',
  'amq',
  'orospu',
  'oruspu',
  'yarrak',
  'yarak',
  'gotveren',
  'siktir',
  'sikik',
  'sikim',
  'sikeyim',
  'sikerim',
  'sikis',
  'amcik',
  'aminakoy',
  'amkoy',
  'amina',
  'ibne',
  'kahpe',
  'pezevenk',
  'yavsak',
  'kaltak',
  'surtuk',
  'fahise',
  'tasak',
  'dassak',
  'dalyarak',
  'ananisik',
  'fuck',
  'fucker',
  'fucking',
  'fck',
  'shit',
  'bitch',
  'btch',
  'asshole',
  'bastard',
  'cunt',
  'whore',
  'slut',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'hitler',
  'nazi',
  'porno',
  'sakso',
  'otuzbir',
  'penis',
  'vajina',
];

/**
 * Short or ambiguous terms checked ONLY as full tokens or full stripped input
 * to prevent false positives inside normal Turkish/English words.
 */
const EXACT_PROFANITY = new Set([
  'am',
  'amk',
  'amq',
  'aq',
  'mk',
  'oc',
  'pic',
  'sik',
  'siki',
  'got',
  'bok',
  'pust',
  'skm',
  'sktr',
  'fuk',
  'sht',
  'cnt',
  'dick',
  'cock',
  'ass',
  'porn',
  'sex',
  'seks',
  'pussy',
  'anal',
  'meme',
  'sg',
]);

function turkishLower(value: string): string {
  return value.toLocaleLowerCase('tr-TR');
}

function foldDiacritics(value: string): string {
  return value
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeLeetspeak(value: string): string {
  return value
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

function collapseRepeats(value: string): string {
  return value.replace(/(.)\1+/g, '$1');
}

function stripNonAlnum(value: string): string {
  return value.replace(/[^a-z0-9]/g, '');
}

function normalizeForCheck(raw: string): string {
  return normalizeLeetspeak(foldDiacritics(turkishLower(raw)));
}

function expandWildcards(normalized: string): string[] {
  if (!normalized.includes('*')) {
    return [normalized];
  }
  return ['', 'a', 'e', 'i', 'o', 'u'].map((replacement) =>
    normalized.replace(/\*/g, replacement)
  );
}

function hasProfanity(input: string): boolean {
  const trRaw = turkishLower(input);
  const rawTokens = trRaw.split(/[\s_.\-/\\|]+/).filter(Boolean);

  // Build normalized candidate strings (expanding '*' wildcards only when present).
  // Strip out confirmed multi-letter benign Turkish tokens before concatenated substring matching
  // so phrases like "Sıkı Kutu" never concatenate into folded "sikikutu".
  const filteredForConcat = rawTokens
    .filter((tok) => {
      if (tok.includes('*')) return true;
      const clean = tok.replace(/[^\p{L}\p{N}]/gu, '');
      if (clean.length >= 3 && (BENIGN_TURKISH_EXACT.has(clean) || BENIGN_TURKISH_EXACT.has(collapseRepeats(clean)))) {
        return false;
      }
      return true;
    })
    .join(' ');
  const candidates = filteredForConcat ? expandWildcards(normalizeForCheck(filteredForConcat)) : [];

  for (const candidate of candidates) {
    const stripped = stripNonAlnum(candidate);
    const collapsed = collapseRepeats(stripped);

    for (const term of SUBSTRING_PROFANITY) {
      if (stripped.includes(term) || collapsed.includes(term)) {
        return true;
      }
    }

    // Whole stripped check catches dot/space evasion like "a.m.k", "o.c", "s 1 k".
    const wholeTurkishStripped = trRaw.replace(/[^\p{L}\p{N}]/gu, '');
    const wholeTurkishCollapsed = collapseRepeats(wholeTurkishStripped);
    const isWholeBenign =
      !input.includes('*') &&
      (BENIGN_TURKISH_EXACT.has(wholeTurkishStripped) ||
        BENIGN_TURKISH_EXACT.has(wholeTurkishCollapsed));

    if (!isWholeBenign) {
      if (EXACT_PROFANITY.has(stripped) || EXACT_PROFANITY.has(collapsed)) {
        return true;
      }
    }
  }

  // Token-level check catches combinations like "amk_usta", "p1c_ali", "s1k".
  for (const trToken of rawTokens) {
    const cleanTrToken = trToken.replace(/[^\p{L}\p{N}*]/gu, '');
    if (!cleanTrToken) {
      continue;
    }

    // Skip benign Turkish exact words (only when no wildcard masking is used).
    if (!cleanTrToken.includes('*')) {
      const collapsedTr = collapseRepeats(cleanTrToken);
      if (
        BENIGN_TURKISH_EXACT.has(cleanTrToken) ||
        BENIGN_TURKISH_EXACT.has(collapsedTr)
      ) {
        continue;
      }
    }

    const tokenVariants = expandWildcards(normalizeForCheck(cleanTrToken));
    for (const variant of tokenVariants) {
      const strippedToken = stripNonAlnum(variant);
      const collapsedToken = collapseRepeats(strippedToken);

      if (
        EXACT_PROFANITY.has(strippedToken) ||
        EXACT_PROFANITY.has(collapsedToken)
      ) {
        return true;
      }

      for (const term of SUBSTRING_PROFANITY) {
        if (strippedToken.includes(term) || collapsedToken.includes(term)) {
          return true;
        }
      }
    }
  }

  return false;
}

function hasImpersonation(input: string): boolean {
  const normalized = normalizeForCheck(input);
  const stripped = stripNonAlnum(normalized);
  const collapsed = collapseRepeats(stripped);
  const tokens = normalized
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  for (const term of IMPERSONATION_TERMS) {
    if (
      stripped === term ||
      collapsed === term ||
      stripped.includes(term) ||
      collapsed.includes(term) ||
      tokens.includes(term)
    ) {
      return true;
    }
  }
  return false;
}

function hasUrlOrDomain(input: string): boolean {
  const folded = foldDiacritics(turkishLower(input));
  return URL_DOMAIN_PATTERNS.some((pattern) => pattern.test(folded));
}

export function validateUsername(raw: string): UsernameValidationResult {
  const sanitized = raw.trim().replace(/\s+/g, ' ');

  if (sanitized.length === 0) {
    return { valid: false, reason: 'Lütfen bir kullanıcı adı gir.' };
  }

  if (sanitized.length < MIN_LENGTH) {
    return {
      valid: false,
      reason: `Kullanıcı adı en az ${MIN_LENGTH} karakter olmalıdır.`,
    };
  }

  if (sanitized.length > MAX_LENGTH) {
    return {
      valid: false,
      reason: `Kullanıcı adı en fazla ${MAX_LENGTH} karakter olabilir.`,
    };
  }

  if (hasUrlOrDomain(sanitized)) {
    return {
      valid: false,
      reason: 'Kullanıcı adında bağlantı veya alan adı kullanılamaz.',
    };
  }

  if (hasProfanity(sanitized)) {
    return {
      valid: false,
      reason: 'Uygunsuz kelime veya ifade kullanılamaz.',
    };
  }

  if (hasImpersonation(sanitized)) {
    return {
      valid: false,
      reason: 'Bu kullanıcı adı sistem/yönetici adıyla çakışıyor.',
    };
  }

  if (!ALLOWED_USERNAME_REGEX.test(sanitized)) {
    return {
      valid: false,
      reason: 'Yalnızca harf, rakam, boşluk, "_" ve "-" kullanılabilir.',
    };
  }

  if (!HAS_LETTER_REGEX.test(sanitized)) {
    return {
      valid: false,
      reason: 'Kullanıcı adı yalnızca rakam veya sembollerden oluşamaz.',
    };
  }

  return { valid: true, sanitized };
}
