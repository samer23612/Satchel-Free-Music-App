// name, own name, the Archive's language labels
export const LANGUAGES = [
  ['Arabic', 'العربية', 'ara arabic'], ['Bengali', 'বাংলা', 'ben bengali'], ['Chinese', '中文', 'chi zho chinese mandarin cantonese'], ['Dutch', 'Nederlands', 'dut nld dutch'],
  ['English', 'English', 'eng english'], ['Filipino', 'Filipino', 'tgl fil tagalog filipino'], ['French', 'Français', 'fre fra french'], ['German', 'Deutsch', 'ger deu german'],
  ['Greek', 'Ελληνικά', 'gre ell greek'], ['Hebrew', 'עברית', 'heb hebrew'], ['Hindi', 'हिन्दी', 'hin hindi'], ['Indonesian', 'Bahasa Indonesia', 'ind indonesian'],
  ['Italian', 'Italiano', 'ita italian'], ['Japanese', '日本語', 'jpn japanese'], ['Korean', '한국어', 'kor korean'], ['Persian', 'فارسی', 'per fas persian farsi'],
  ['Polish', 'Polski', 'pol polish'], ['Portuguese', 'Português', 'por portuguese'], ['Punjabi', 'ਪੰਜਾਬੀ', 'pan punjabi'], ['Romanian', 'Română', 'rum ron romanian'],
  ['Russian', 'Русский', 'rus russian'], ['Spanish', 'Español', 'spa spanish'], ['Swahili', 'Kiswahili', 'swa swahili'], ['Swedish', 'Svenska', 'swe swedish'],
  ['Tamil', 'தமிழ்', 'tam tamil'], ['Telugu', 'తెలుగు', 'tel telugu'], ['Thai', 'ไทย', 'tha thai'], ['Turkish', 'Türkçe', 'tur turkish'],
  ['Ukrainian', 'Українська', 'ukr ukrainian'], ['Urdu', 'اردو', 'urd urdu'], ['Vietnamese', 'Tiếng Việt', 'vie vietnamese'], ['Yoruba', 'Yorùbá', 'yor yoruba'],
];
export function findLanguage(text) {
  const t = (text || '').trim().toLowerCase();
  const l = LANGUAGES.find(([name, own, codes]) => name.toLowerCase() === t || own.toLowerCase() === t || codes.split(' ').includes(t));
  return l ? { name: l[0], own: l[1], codes: l[2].split(' ') } : null;
}
