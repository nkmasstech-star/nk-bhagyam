// Bad-word filter for posts and comments: English, Tamil, Malayalam, Hindi (native script and typed in English letters).
// Catches spacing/dots between letters (f.u.c.k), repeated letters (fuuuck) and number-for-letter tricks (f4ck, sh1t).
// Words that are also normal words or names (e.g. Sunni, Andi, kutti = child, Rand) are left out on purpose.
// Short words only match as a whole word, so normal words that contain them are not blocked.
const RAW = [
  // English
  'fuck', 'fucker', 'fucking', 'motherfucker', 'fck', 'fuk', 'bitch', 'bastard', 'asshole', 'arsehole', 'dickhead', 'dick', 'cock', 'pussy', 'cunt',
  'whore', 'slut', 'shit', 'bullshit', 'wanker', 'prick', 'nigger', 'nigga', 'retard', 'porn', 'sex', 'sexy', 'boobs', 'nude', 'nudes', 'horny', 'blowjob', 'jerk off',
  // Tamil (English letters)
  'ommala', 'omala', 'ommaala', 'otha', 'ootha', 'othaa', 'thevidiya', 'thevdiya', 'thevudiya', 'thevidia', 'punda', 'pundai', 'pundamavan', 'oombu', 'umbu',
  'koothi', 'kudhi', 'thayoli', 'thaayoli', 'poolu', 'pool mavan', 'sootha', 'soothu', 'pottai', 'mayiru', 'mairu', 'baadu', 'kena koothi', 'loosu punda', 'ookka', 'ommaley',
  // Malayalam (English letters)
  'myre', 'myru', 'myran', 'mayir', 'mayiran', 'poori', 'poorimon', 'pooru', 'pooran', 'kunna', 'kunne', 'koothichi', 'oombi', 'oomban', 'thendi', 'pulayadi', 'pulayadimon',
  'kazhuveri', 'patti kazhuveri', 'thayoli mon', 'nayinte mon', 'naayinte mon',
  // Hindi (English letters)
  'madarchod', 'maderchod', 'madarchood', 'behenchod', 'bhenchod', 'benchod', 'behnchod', 'chutiya', 'chutia', 'chootiya', 'chut', 'choot', 'lund', 'lauda', 'lavda', 'loda', 'lodu',
  'gaand', 'gand', 'gandu', 'randi', 'harami', 'haramzada', 'bhosdi', 'bhosdike', 'bhosadike', 'bsdk', 'chodu', 'chod', 'jhaat', 'jhant', 'kamina', 'saala kutta',
  // Tamil script
  'தேவிடியா', 'தேவுடியா', 'ஓத்தா', 'ஓத்த', 'ஒத்தா', 'புண்ட', 'புண்டை', 'சுன்னி', 'ஓம்பு', 'ஊம்பு', 'கூதி', 'தாயோளி', 'பூளு', 'மயிரு', 'பொட்டை', 'சூத்து', 'ஓக்க', 'அம்மால',
  // Malayalam script
  'മൈര്', 'മൈരേ', 'മൈരൻ', 'മയിര്', 'പൂറ്', 'പൂറി', 'പൂറിമോൻ', 'കുണ്ണ', 'തായോളി', 'തെണ്ടി', 'കൂത്തിച്ചി', 'ഊമ്പ്', 'ഊമ്പി', 'പുലയാടി', 'കഴുവേറി', 'നായിന്റെ മോൻ',
  // Hindi script
  'मादरचोद', 'बहनचोद', 'भेनचोद', 'बहनचोद', 'चूतिया', 'चुतिया', 'चूत', 'लंड', 'लौड़ा', 'लौडा', 'गांड', 'गांडू', 'रंडी', 'हरामी', 'हरामजादा', 'भोसड़ी', 'भोसडीके', 'चोद', 'झाट',
];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
const INDIC = /[ऀ-ൿ]/;
const LETTER = /[a-zऀ-ൿ]/;
// lower case, number-for-letter swaps, repeated letters made single
function norm(s) {
  return String(s || '').normalize('NFC').toLowerCase().replace(/[​-‍﻿]/g, '')
    .replace(/[0134578@$!]/g, (c) => LEET[c] || c).replace(/([a-z])\1+/g, '$1');
}
const WORDS = [...new Set(RAW.map((w) => norm(w)))];
const LONG = WORDS.filter((w) => INDIC.test(w) || w.replace(/ /g, '').length >= 5).map((w) => w.replace(/ /g, ''));
const SHORT = new Set(WORDS.filter((w) => !INDIC.test(w) && w.replace(/ /g, '').length < 5 && !w.includes(' ')));
const SHORT_PHRASE = WORDS.filter((w) => !INDIC.test(w) && w.includes(' ') && w.replace(/ /g, '').length < 5);

export function hasBadWord(text) {
  const n = norm(text);
  if (!n.trim()) return false;
  const squashed = [...n].filter((c) => LETTER.test(c)).join('');
  if (LONG.some((w) => squashed.includes(w))) return true;
  const tokens = n.split(/[^a-zऀ-ൿ]+/).filter(Boolean);
  if (tokens.some((t) => SHORT.has(t))) return true;
  // short word spelled with gaps: "s h i t", "f.u.c.k"
  const singles = n.split(/[^a-z]+/).filter(Boolean);
  for (let i = 0; i < singles.length; i += 1) {
    if (singles[i].length !== 1) continue;
    let j = i; let w = ''; while (j < singles.length && singles[j].length === 1) { w += singles[j]; j += 1; }
    if (w.length >= 3 && (SHORT.has(w) || [...SHORT].some((x) => w.includes(x)))) return true;
    i = j;
  }
  return SHORT_PHRASE.some((p) => n.includes(p));
}
