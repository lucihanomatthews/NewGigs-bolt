export interface CurrencyInfo {
  countryCode: string;
  countryName: string;
  currencyCode: string;
  currencySymbol: string;
}

const EURO_COUNTRIES: Record<string, string> = {
  AT: 'Austria',
  BE: 'Belgium',
  HR: 'Croatia',
  CY: 'Cyprus',
  EE: 'Estonia',
  FI: 'Finland',
  FR: 'France',
  DE: 'Germany',
  GR: 'Greece',
  IE: 'Ireland',
  IT: 'Italy',
  LV: 'Latvia',
  LT: 'Lithuania',
  LU: 'Luxembourg',
  MT: 'Malta',
  NL: 'Netherlands',
  PT: 'Portugal',
  SK: 'Slovakia',
  SI: 'Slovenia',
  ES: 'Spain',
};

const COUNTRY_TO_CURRENCY: Record<string, { code: string; symbol: string; countryName: string }> = {
  ...Object.fromEntries(
    Object.entries(EURO_COUNTRIES).map(([cc, name]) => [
      cc,
      { code: 'EUR', symbol: '€', countryName: name },
    ])
  ),
  US: { code: 'USD', symbol: '$', countryName: 'United States' },
  GB: { code: 'GBP', symbol: '£', countryName: 'United Kingdom' },
  UK: { code: 'GBP', symbol: '£', countryName: 'United Kingdom' },
  CA: { code: 'CAD', symbol: 'CA$', countryName: 'Canada' },
  AU: { code: 'AUD', symbol: 'A$', countryName: 'Australia' },
  NZ: { code: 'NZD', symbol: 'NZ$', countryName: 'New Zealand' },
  CH: { code: 'CHF', symbol: 'CHF ', countryName: 'Switzerland' },
  NO: { code: 'NOK', symbol: 'kr ', countryName: 'Norway' },
  SE: { code: 'SEK', symbol: 'kr ', countryName: 'Sweden' },
  DK: { code: 'DKK', symbol: 'kr ', countryName: 'Denmark' },
  PL: { code: 'PLN', symbol: 'zł', countryName: 'Poland' },
  CZ: { code: 'CZK', symbol: 'Kč', countryName: 'Czechia' },
  HU: { code: 'HUF', symbol: 'Ft ', countryName: 'Hungary' },
  RO: { code: 'RON', symbol: 'lei ', countryName: 'Romania' },
  BG: { code: 'BGN', symbol: 'лв', countryName: 'Bulgaria' },
  UA: { code: 'UAH', symbol: '₴', countryName: 'Ukraine' },
  RU: { code: 'RUB', symbol: '₽', countryName: 'Russia' },
  TR: { code: 'TRY', symbol: '₺', countryName: 'Turkey' },
  NG: { code: 'NGN', symbol: '₦', countryName: 'Nigeria' },
  GH: { code: 'GHS', symbol: 'GH₵', countryName: 'Ghana' },
  KE: { code: 'KES', symbol: 'KSh ', countryName: 'Kenya' },
  ZA: { code: 'ZAR', symbol: 'R', countryName: 'South Africa' },
  EG: { code: 'EGP', symbol: 'E£', countryName: 'Egypt' },
  MA: { code: 'MAD', symbol: 'MAD ', countryName: 'Morocco' },
  TZ: { code: 'TZS', symbol: 'TSh ', countryName: 'Tanzania' },
  UG: { code: 'UGX', symbol: 'USh ', countryName: 'Uganda' },
  RW: { code: 'RWF', symbol: 'RF ', countryName: 'Rwanda' },
  ET: { code: 'ETB', symbol: 'Br ', countryName: 'Ethiopia' },
  SN: { code: 'XOF', symbol: 'CFA ', countryName: 'Senegal' },
  CI: { code: 'XOF', symbol: 'CFA ', countryName: "Côte d'Ivoire" },
  CM: { code: 'XAF', symbol: 'FCFA ', countryName: 'Cameroon' },
  AE: { code: 'AED', symbol: 'AED ', countryName: 'United Arab Emirates' },
  SA: { code: 'SAR', symbol: 'SAR ', countryName: 'Saudi Arabia' },
  QA: { code: 'QAR', symbol: 'QAR ', countryName: 'Qatar' },
  KW: { code: 'KWD', symbol: 'KD ', countryName: 'Kuwait' },
  BH: { code: 'BHD', symbol: 'BD ', countryName: 'Bahrain' },
  OM: { code: 'OMR', symbol: 'OMR ', countryName: 'Oman' },
  JO: { code: 'JOD', symbol: 'JD ', countryName: 'Jordan' },
  IL: { code: 'ILS', symbol: '₪', countryName: 'Israel' },
  IN: { code: 'INR', symbol: '₹', countryName: 'India' },
  PK: { code: 'PKR', symbol: 'Rs ', countryName: 'Pakistan' },
  BD: { code: 'BDT', symbol: '৳', countryName: 'Bangladesh' },
  LK: { code: 'LKR', symbol: 'Rs ', countryName: 'Sri Lanka' },
  NP: { code: 'NPR', symbol: 'Rs ', countryName: 'Nepal' },
  JP: { code: 'JPY', symbol: '¥', countryName: 'Japan' },
  CN: { code: 'CNY', symbol: '¥', countryName: 'China' },
  HK: { code: 'HKD', symbol: 'HK$', countryName: 'Hong Kong' },
  TW: { code: 'TWD', symbol: 'NT$', countryName: 'Taiwan' },
  KR: { code: 'KRW', symbol: '₩', countryName: 'South Korea' },
  SG: { code: 'SGD', symbol: 'S$', countryName: 'Singapore' },
  MY: { code: 'MYR', symbol: 'RM ', countryName: 'Malaysia' },
  TH: { code: 'THB', symbol: '฿', countryName: 'Thailand' },
  ID: { code: 'IDR', symbol: 'Rp ', countryName: 'Indonesia' },
  PH: { code: 'PHP', symbol: '₱', countryName: 'Philippines' },
  VN: { code: 'VND', symbol: '₫', countryName: 'Vietnam' },
  BR: { code: 'BRL', symbol: 'R$', countryName: 'Brazil' },
  MX: { code: 'MXN', symbol: 'MX$', countryName: 'Mexico' },
  AR: { code: 'ARS', symbol: 'ARS ', countryName: 'Argentina' },
  CO: { code: 'COP', symbol: 'COP ', countryName: 'Colombia' },
  CL: { code: 'CLP', symbol: 'CLP ', countryName: 'Chile' },
  PE: { code: 'PEN', symbol: 'S/', countryName: 'Peru' },
};

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Europe/London': 'GB',
  'Europe/Belfast': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Vienna': 'AT',
  'Europe/Lisbon': 'PT',
  'Europe/Athens': 'GR',
  'Europe/Helsinki': 'FI',
  'Europe/Zurich': 'CH',
  'Europe/Oslo': 'NO',
  'Europe/Stockholm': 'SE',
  'Europe/Copenhagen': 'DK',
  'Europe/Warsaw': 'PL',
  'Europe/Prague': 'CZ',
  'Europe/Budapest': 'HU',
  'Europe/Bucharest': 'RO',
  'Europe/Sofia': 'BG',
  'Europe/Kyiv': 'UA',
  'Europe/Kiev': 'UA',
  'Europe/Moscow': 'RU',
  'Europe/Istanbul': 'TR',
  'Africa/Lagos': 'NG',
  'Africa/Accra': 'GH',
  'Africa/Nairobi': 'KE',
  'Africa/Johannesburg': 'ZA',
  'Africa/Cairo': 'EG',
  'Africa/Casablanca': 'MA',
  'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Kampala': 'UG',
  'Africa/Kigali': 'RW',
  'Africa/Addis_Ababa': 'ET',
  'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM',
  'Asia/Amman': 'JO',
  'Asia/Jerusalem': 'IL',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD',
  'Asia/Colombo': 'LK',
  'Asia/Kathmandu': 'NP',
  'Asia/Tokyo': 'JP',
  'Asia/Shanghai': 'CN',
  'Asia/Hong_Kong': 'HK',
  'Asia/Taipei': 'TW',
  'Asia/Seoul': 'KR',
  'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Bangkok': 'TH',
  'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU',
  'Pacific/Auckland': 'NZ',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Detroit': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Montreal': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/Mexico_City': 'MX',
  'America/Cancun': 'MX',
  'America/Monterrey': 'MX',
  'America/Sao_Paulo': 'BR',
  'America/Rio_Branco': 'BR',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Buenos_Aires': 'AR',
  'America/Bogota': 'CO',
  'America/Santiago': 'CL',
  'America/Lima': 'PE',
};

export const CURRENCY_OPTIONS: Array<{ countryCode: string; label: string; currencyCode: string; symbol: string }> = [
  { countryCode: 'US', label: 'United States — USD ($)', currencyCode: 'USD', symbol: '$' },
  { countryCode: 'GB', label: 'United Kingdom — GBP (£)', currencyCode: 'GBP', symbol: '£' },
  { countryCode: 'FR', label: 'Eurozone — EUR (€)', currencyCode: 'EUR', symbol: '€' },
  { countryCode: 'CA', label: 'Canada — CAD (CA$)', currencyCode: 'CAD', symbol: 'CA$' },
  { countryCode: 'AU', label: 'Australia — AUD (A$)', currencyCode: 'AUD', symbol: 'A$' },
  { countryCode: 'NG', label: 'Nigeria — NGN (₦)', currencyCode: 'NGN', symbol: '₦' },
  { countryCode: 'GH', label: 'Ghana — GHS (GH₵)', currencyCode: 'GHS', symbol: 'GH₵' },
  { countryCode: 'KE', label: 'Kenya — KES (KSh)', currencyCode: 'KES', symbol: 'KSh ' },
  { countryCode: 'ZA', label: 'South Africa — ZAR (R)', currencyCode: 'ZAR', symbol: 'R' },
  { countryCode: 'IN', label: 'India — INR (₹)', currencyCode: 'INR', symbol: '₹' },
  { countryCode: 'JP', label: 'Japan — JPY (¥)', currencyCode: 'JPY', symbol: '¥' },
  { countryCode: 'CN', label: 'China — CNY (¥)', currencyCode: 'CNY', symbol: '¥' },
  { countryCode: 'KR', label: 'South Korea — KRW (₩)', currencyCode: 'KRW', symbol: '₩' },
  { countryCode: 'AE', label: 'UAE — AED', currencyCode: 'AED', symbol: 'AED ' },
  { countryCode: 'SA', label: 'Saudi Arabia — SAR', currencyCode: 'SAR', symbol: 'SAR ' },
  { countryCode: 'CH', label: 'Switzerland — CHF', currencyCode: 'CHF', symbol: 'CHF ' },
  { countryCode: 'BR', label: 'Brazil — BRL (R$)', currencyCode: 'BRL', symbol: 'R$' },
  { countryCode: 'MX', label: 'Mexico — MXN (MX$)', currencyCode: 'MXN', symbol: 'MX$' },
  { countryCode: 'NZ', label: 'New Zealand — NZD (NZ$)', currencyCode: 'NZD', symbol: 'NZ$' },
  { countryCode: 'SG', label: 'Singapore — SGD (S$)', currencyCode: 'SGD', symbol: 'S$' },
  { countryCode: 'HK', label: 'Hong Kong — HKD (HK$)', currencyCode: 'HKD', symbol: 'HK$' },
  { countryCode: 'PH', label: 'Philippines — PHP (₱)', currencyCode: 'PHP', symbol: '₱' },
  { countryCode: 'TR', label: 'Turkey — TRY (₺)', currencyCode: 'TRY', symbol: '₺' },
  { countryCode: 'PL', label: 'Poland — PLN (zł)', currencyCode: 'PLN', symbol: 'zł' },
  { countryCode: 'SE', label: 'Sweden — SEK (kr)', currencyCode: 'SEK', symbol: 'kr ' },
  { countryCode: 'NO', label: 'Norway — NOK (kr)', currencyCode: 'NOK', symbol: 'kr ' },
  { countryCode: 'DK', label: 'Denmark — DKK (kr)', currencyCode: 'DKK', symbol: 'kr ' },
  { countryCode: 'EG', label: 'Egypt — EGP (E£)', currencyCode: 'EGP', symbol: 'E£' },
  { countryCode: 'PK', label: 'Pakistan — PKR (Rs)', currencyCode: 'PKR', symbol: 'Rs ' },
  { countryCode: 'TH', label: 'Thailand — THB (฿)', currencyCode: 'THB', symbol: '฿' },
  { countryCode: 'ID', label: 'Indonesia — IDR (Rp)', currencyCode: 'IDR', symbol: 'Rp ' },
  { countryCode: 'VN', label: 'Vietnam — VND (₫)', currencyCode: 'VND', symbol: '₫' },
];

export function getCurrencyInfoByCountry(countryCode?: string | null, fallbackCountryName?: string): CurrencyInfo {
  const upper = (countryCode || '').trim().toUpperCase();
  if (upper && COUNTRY_TO_CURRENCY[upper]) {
    const entry = COUNTRY_TO_CURRENCY[upper];
    return {
      countryCode: upper,
      countryName: fallbackCountryName || entry.countryName,
      currencyCode: entry.code,
      currencySymbol: entry.symbol,
    };
  }
  return {
    countryCode: upper || 'US',
    countryName: fallbackCountryName || 'United States',
    currencyCode: 'USD',
    currencySymbol: '$',
  };
}

export function detectInitialCountryAndCurrency(): CurrencyInfo {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      return getCurrencyInfoByCountry(TIMEZONE_TO_COUNTRY[tz]);
    }
  } catch {
    // ignore Intl restriction
  }

  try {
    const locales = [...(navigator.languages || []), navigator.language].filter(Boolean);
    for (const loc of locales) {
      const parts = loc.split(/[-_]/);
      if (parts.length >= 2) {
        const region = parts[parts.length - 1].toUpperCase();
        if (region.length === 2 && COUNTRY_TO_CURRENCY[region]) {
          return getCurrencyInfoByCountry(region);
        }
      }
    }
  } catch {
    // ignore navigator restriction
  }

  return getCurrencyInfoByCountry('US');
}

export function localizeMoneyString(value: string, currencySymbol: string): string {
  if (!value) return value;
  return value.replace(/\$(\d)/g, (_, digit: string) => `${currencySymbol}${digit}`);
}

export function formatInputPriceWithCurrency(rawPrice: string, currencySymbol: string): string {
  const trimmed = rawPrice.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith(currencySymbol.trim())) {
    return trimmed;
  }
  if (/^\$\d/.test(trimmed)) {
    return `${currencySymbol}${trimmed.slice(1)}`;
  }
  if (/^[0-9]/.test(trimmed)) {
    return `${currencySymbol}${trimmed}`;
  }
  return trimmed;
}
