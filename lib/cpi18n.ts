// Copilot in English, Bangla and Hindi: interface words, the spoken updates and the "why this trade" explanation.
// Everything here is built from the code-made analysis, so it is free (no AI call) and uses only real levels.
import { fmt, spoken, SYMS, type Analysis, type Idea } from './copilot';

export type CpLang = 'en' | 'bn' | 'hi';
export const CP_LANGS: { id: CpLang; name: string; speech: string }[] = [
  { id: 'en', name: 'English', speech: 'en-US' },
  { id: 'bn', name: 'বাংলা', speech: 'bn-BD' },
  { id: 'hi', name: 'हिन्दी', speech: 'hi-IN' },
];
export const isCpLang = (x: unknown): x is CpLang => x === 'en' || x === 'bn' || x === 'hi';
export const speechLang = (l: CpLang) => CP_LANGS.find((x) => x.id === l)!.speech;

const UI = {
  en: {
    start: 'Tap to start Copilot', startBtn: 'Start Copilot', talk: 'Tap to talk', stopAns: 'Stop & answer', mute: 'Mute', unmute: 'Unmute',
    listening: 'Listening…', thinking: 'Thinking…', speaking: 'Copilot is speaking', watching: 'Watching the market', muted: 'Muted · still watching',
    intro: 'Copilot reads the chart, the dollar, oil and the news calendar, and tells you what changed every few minutes. Tap the orb to turn on the voice.',
    listenCap: 'Listening… ask about the chart, levels or the idea.', foot: 'Questions use 1 AI credit. Updates and explanations are free.',
    why: 'Why this trade', explain: 'Explain by voice', practice: 'Practice on demo', entry: 'Entry', sl: 'Stop loss', plan: 'Risk & plan',
    signIn: 'Please sign up or log in to ask Copilot questions. Automatic updates keep running.', missed: 'I didn’t catch that. Tap and try again.',
    blocked: 'Microphone access was blocked. Allow it in the browser, or type your question.', noSR: 'Voice input works in Chrome and Edge. Type your question instead.',
    ask: 'Ask about the chart…', askBtn: 'Ask', lang: 'Copilot language', error: 'Something went wrong. Please try again.',
    noVoice: 'HD voice is busy and this device has no voice for this language, so the answer is shown as text.',
  },
  bn: {
    start: 'কপাইলট চালু করতে ট্যাপ করুন', startBtn: 'কপাইলট চালু করুন', talk: 'কথা বলতে ট্যাপ করুন', stopAns: 'থামুন ও উত্তর দিন', mute: 'মিউট', unmute: 'আনমিউট',
    listening: 'শুনছি…', thinking: 'ভাবছি…', speaking: 'কপাইলট বলছে', watching: 'মার্কেট দেখছি', muted: 'মিউট · এখনও দেখছি',
    intro: 'কপাইলট চার্ট, ডলার, অয়েল আর নিউজ ক্যালেন্ডার পড়ে, আর কয়েক মিনিট পরপর জানায় কী বদলাল। ভয়েস চালু করতে অর্বে ট্যাপ করুন।',
    listenCap: 'শুনছি… চার্ট, লেভেল বা আইডিয়া নিয়ে প্রশ্ন করুন।', foot: 'প্রশ্ন করলে 1 AI ক্রেডিট লাগে। আপডেট আর ব্যাখ্যা ফ্রি।',
    why: 'কেন এই ট্রেড', explain: 'ভয়েসে বুঝিয়ে বলুন', practice: 'ডেমোতে প্র্যাকটিস', entry: 'এন্ট্রি', sl: 'স্টপ লস', plan: 'রিস্ক ও প্ল্যান',
    signIn: 'কপাইলটকে প্রশ্ন করতে সাইন আপ বা লগ ইন করুন। অটো আপডেট চলতে থাকবে।', missed: 'বুঝতে পারিনি। আবার ট্যাপ করে বলুন।',
    blocked: 'মাইক্রোফোন ব্লক করা আছে। ব্রাউজারে অনুমতি দিন, অথবা প্রশ্ন লিখে পাঠান।', noSR: 'ভয়েস ইনপুট Chrome আর Edge এ কাজ করে। প্রশ্ন লিখে পাঠান।',
    ask: 'চার্ট নিয়ে প্রশ্ন করুন…', askBtn: 'জিজ্ঞেস', lang: 'কপাইলটের ভাষা', error: 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।',
    noVoice: 'HD ভয়েস এখন ব্যস্ত, আর এই ডিভাইসে বাংলা ভয়েস নেই, তাই উত্তরটা লেখায় দেখানো হচ্ছে।',
  },
  hi: {
    start: 'Copilot शुरू करने के लिए टैप करें', startBtn: 'Copilot शुरू करें', talk: 'बोलने के लिए टैप करें', stopAns: 'रोकें और जवाब दें', mute: 'म्यूट', unmute: 'अनम्यूट',
    listening: 'सुन रहा हूँ…', thinking: 'सोच रहा हूँ…', speaking: 'Copilot बोल रहा है', watching: 'मार्केट देख रहा हूँ', muted: 'म्यूट · अभी भी देख रहा हूँ',
    intro: 'Copilot चार्ट, डॉलर, ऑयल और न्यूज़ कैलेंडर पढ़ता है, और हर कुछ मिनट में बताता है कि क्या बदला। आवाज़ चालू करने के लिए ऑर्ब पर टैप करें।',
    listenCap: 'सुन रहा हूँ… चार्ट, लेवल या आइडिया के बारे में पूछें।', foot: 'सवाल पूछने पर 1 AI क्रेडिट लगता है। अपडेट और व्याख्या मुफ़्त हैं।',
    why: 'यह ट्रेड क्यों', explain: 'आवाज़ में समझाएँ', practice: 'डेमो पर प्रैक्टिस', entry: 'एंट्री', sl: 'स्टॉप लॉस', plan: 'रिस्क और प्लान',
    signIn: 'Copilot से सवाल पूछने के लिए साइन अप या लॉग इन करें। अपने-आप होने वाले अपडेट चलते रहेंगे।', missed: 'समझ नहीं आया। फिर से टैप करके बोलें।',
    blocked: 'माइक्रोफ़ोन ब्लॉक है। ब्राउज़र में अनुमति दें, या अपना सवाल लिखें।', noSR: 'आवाज़ से सवाल Chrome और Edge में काम करता है। सवाल लिखकर पूछें।',
    ask: 'चार्ट के बारे में पूछें…', askBtn: 'पूछें', lang: 'Copilot की भाषा', error: 'कुछ गड़बड़ हो गई। फिर से कोशिश करें।',
    noVoice: 'HD आवाज़ अभी व्यस्त है और इस डिवाइस में हिन्दी आवाज़ नहीं है, इसलिए जवाब टेक्स्ट में दिखाया जा रहा है।',
  },
} as const;
export type UiKey = keyof typeof UI.en;
export const ui = (l: CpLang, k: UiKey): string => UI[l][k];

const NAMES: Record<string, { bn: string; hi: string }> = {
  'Asia high': { bn: 'এশিয়া সেশনের হাই', hi: 'एशिया सेशन का हाई' }, 'Asia low': { bn: 'এশিয়া সেশনের লো', hi: 'एशिया सेशन का लो' },
  'London high': { bn: 'লন্ডন সেশনের হাই', hi: 'लंदन सेशन का हाई' }, 'London low': { bn: 'লন্ডন সেশনের লো', hi: 'लंदन सेशन का लो' },
  'New York high': { bn: 'নিউ ইয়র্ক সেশনের হাই', hi: 'न्यूयॉर्क सेशन का हाई' }, 'New York low': { bn: 'নিউ ইয়র্ক সেশনের লো', hi: 'न्यूयॉर्क सेशन का लो' },
  "Previous day's high": { bn: 'আগের দিনের হাই', hi: 'पिछले दिन का हाई' }, "Previous day's low": { bn: 'আগের দিনের লো', hi: 'पिछले दिन का लो' },
  '24h high': { bn: '24 ঘণ্টার হাই', hi: '24 घंटे का हाई' }, '24h low': { bn: '24 ঘণ্টার লো', hi: '24 घंटे का लो' },
  'Swing high': { bn: 'সাম্প্রতিক সুইং হাই', hi: 'हाल का स्विंग हाई' }, 'Swing low': { bn: 'সাম্প্রতিক সুইং লো', hi: 'हाल का स्विंग लो' },
};
const nameOf = (n: string, l: CpLang) => (l === 'en' ? n : NAMES[n]?.[l] ?? n);
const SYM_NAMES: Record<string, { bn: string; hi: string }> = {
  XAUUSD: { bn: 'গোল্ড', hi: 'गोल्ड' }, XAGUSD: { bn: 'সিলভার', hi: 'सिल्वर' }, DXY: { bn: 'ডলার ইনডেক্স', hi: 'डॉलर इंडेक्स' }, OIL: { bn: 'ক্রুড অয়েল', hi: 'क्रूड ऑयल' },
};
const symName = (a: Analysis, l: CpLang) => (l === 'en' ? SYMS[a.sym].name : SYM_NAMES[a.sym][l]);

export type ExplainRow = { k: 'entry' | 'sl' | 'tp' | 'plan'; label: string; price?: string; text: string };

/** Why the entry, stop and each target sit where they do, from the analysis itself. */
export function explain(a: Analysis, i: Idea, l: CpLang): ExplainRow[] {
  const p = (n: number) => fmt(n, a.dp), L = i.dir === 'long';
  const n = a.mtf.filter((b) => b.bias === (L ? 'bull' : 'bear')).length;
  const swp = a.sweeps.find((s) => s.dir === i.dir);
  const risk = Math.abs(i.entry - i.sl), buf = p(a.atr * 0.15), zone = `${p(i.entryBot)}–${p(i.entryTop)}`;
  const kind = i.zone?.kind, basis = i.slBasis?.kind ?? (i.zone ? 'zone' : 'flip');
  const rows: ExplainRow[] = [];

  // Entry
  let entry: string;
  if (!i.zone) {
    entry = {
      en: `If price closes beyond the main idea's stop at ${p(i.slBasis?.p ?? i.entry)}, the main idea has failed, so the plan turns the other way from there.`,
      bn: `মূল আইডিয়ার স্টপ ${p(i.slBasis?.p ?? i.entry)} এর ওপারে দাম ক্লোজ করলে মূল আইডিয়াটা ভুল প্রমাণিত হয়, তাই সেখান থেকে প্ল্যান উল্টো দিকে ঘুরে যায়।`,
      hi: `अगर कीमत मुख्य आइडिया के स्टॉप ${p(i.slBasis?.p ?? i.entry)} के पार क्लोज़ होती है, तो मुख्य आइडिया गलत साबित होता है, इसलिए वहाँ से प्लान उलटी दिशा में बदल जाता है।`,
    }[l];
  } else {
    const what = kind === 'FVG' ? {
      en: `This is a ${L ? 'bullish' : 'bearish'} fair value gap: price ${L ? 'rose' : 'fell'} so fast that it left a gap with little trading. Price often comes back to fill it, and ${L ? 'buyers' : 'sellers'} can step in there again.`,
      bn: `এটা একটা ${L ? 'বুলিশ' : 'বেয়ারিশ'} ফেয়ার ভ্যালু গ্যাপ: দাম এত দ্রুত ${L ? 'উঠেছিল' : 'নেমেছিল'} যে এখানে প্রায় কোনো ট্রেড হয়নি, একটা ফাঁক থেকে গেছে। দাম প্রায়ই এই ফাঁক পূরণ করতে ফিরে আসে, আর সেখানে ${L ? 'বায়াররা' : 'সেলাররা'} আবার ঢুকতে পারে।`,
      hi: `यह एक ${L ? 'बुलिश' : 'बेयरिश'} फेयर वैल्यू गैप है: कीमत इतनी तेज़ी से ${L ? 'बढ़ी' : 'गिरी'} कि यहाँ लगभग कोई ट्रेड नहीं हुआ और एक गैप रह गया। कीमत अक्सर इस गैप को भरने वापस आती है, और वहाँ ${L ? 'बायर्स' : 'सेलर्स'} फिर से आ सकते हैं।`,
    } : {
      en: `This is a ${L ? 'bullish' : 'bearish'} order block: the last place ${L ? 'buyers pushed price up' : 'sellers pushed price down'} hard. When price returns, they often defend it again, so it is a good area to ${L ? 'buy' : 'sell'} from.`,
      bn: `এটা একটা ${L ? 'বুলিশ' : 'বেয়ারিশ'} অর্ডার ব্লক: শেষবার এখান থেকেই ${L ? 'বায়াররা জোরে দাম তুলেছিল' : 'সেলাররা জোরে দাম নামিয়েছিল'}। দাম আবার এখানে ফিরলে তারা প্রায়ই আবার এটা ডিফেন্ড করে, তাই এখান থেকে ${L ? 'বাই' : 'সেল'} করার ভালো জায়গা।`,
      hi: `यह एक ${L ? 'बुलिश' : 'बेयरिश'} ऑर्डर ब्लॉक है: पिछली बार यहीं से ${L ? 'बायर्स ने कीमत को तेज़ी से ऊपर उठाया था' : 'सेलर्स ने कीमत को तेज़ी से नीचे धकेला था'}। कीमत वापस यहाँ आती है तो वे अक्सर इसे फिर से डिफेंड करते हैं, इसलिए यह ${L ? 'बाय' : 'सेल'} करने की अच्छी जगह है।`,
    };
    const ctx = {
      en: `${n} of 4 timeframes point ${L ? 'up' : 'down'}${swp ? `, and the ${swp.name} at ${p(swp.level)} was swept first, taking out the stops there` : ''}.`,
      bn: `4টার মধ্যে ${n}টা টাইমফ্রেম ${L ? 'উপরের' : 'নিচের'} দিকে দেখাচ্ছে${swp ? `, আর আগে ${nameOf(swp.name, 'bn')} ${p(swp.level)} সুইপ হয়েছে, মানে ওখানকার স্টপগুলো তুলে নেওয়া হয়েছে` : ''}।`,
      hi: `4 में से ${n} टाइमफ्रेम ${L ? 'ऊपर' : 'नीचे'} की ओर इशारा कर रहे हैं${swp ? `, और पहले ${nameOf(swp.name, 'hi')} ${p(swp.level)} स्वीप हुआ, यानी वहाँ के स्टॉप निकाल लिए गए` : ''}।`,
    };
    entry = what[l] + ' ' + ctx[l];
  }
  rows.push({ k: 'entry', label: ui(l, 'entry'), price: zone, text: entry });

  // Stop
  const sl = {
    zone: {
      en: `Just ${L ? 'below the bottom' : 'above the top'} of the zone, plus a small buffer of ${buf}. If price closes ${L ? 'below' : 'above'} the zone, ${L ? 'buyers' : 'sellers'} did not hold it and the idea is wrong.`,
      bn: `জোনের ${L ? 'নিচের কিনারার ঠিক নিচে' : 'উপরের কিনারার ঠিক উপরে'}, সাথে ${buf} এর ছোট একটা বাফার। দাম জোনের ${L ? 'নিচে' : 'উপরে'} ক্লোজ করলে বোঝা যাবে ${L ? 'বায়াররা' : 'সেলাররা'} জোনটা ধরে রাখতে পারেনি, তখন আইডিয়াটা ভুল।`,
      hi: `ज़ोन के ${L ? 'निचले किनारे के ठीक नीचे' : 'ऊपरी किनारे के ठीक ऊपर'}, साथ में ${buf} का छोटा बफ़र। अगर कीमत ज़ोन के ${L ? 'नीचे' : 'ऊपर'} क्लोज़ होती है, तो ${L ? 'बायर्स' : 'सेलर्स'} ज़ोन नहीं बचा पाए और आइडिया गलत है।`,
    },
    swing: {
      en: `Beyond the recent swing ${L ? 'low' : 'high'} at ${p(i.slBasis?.p ?? i.sl)}, plus a small buffer of ${buf}. Price breaking that ${L ? 'low' : 'high'} would mean the ${L ? 'up' : 'down'} move has failed.`,
      bn: `সাম্প্রতিক সুইং ${L ? 'লো' : 'হাই'} ${p(i.slBasis?.p ?? i.sl)} এর ${L ? 'নিচে' : 'উপরে'}, সাথে ${buf} এর ছোট বাফার। দাম ওই ${L ? 'লো' : 'হাই'} ভাঙলে বোঝা যাবে ${L ? 'উপরের' : 'নিচের'} দিকের মুভটা ব্যর্থ হয়েছে।`,
      hi: `हाल के स्विंग ${L ? 'लो' : 'हाई'} ${p(i.slBasis?.p ?? i.sl)} के ${L ? 'नीचे' : 'ऊपर'}, साथ में ${buf} का छोटा बफ़र। कीमत उस ${L ? 'लो' : 'हाई'} को तोड़ दे तो ${L ? 'ऊपर' : 'नीचे'} की चाल फेल मानी जाएगी।`,
    },
    min: {
      en: `The zone is narrow, so the stop sits ${p(risk)} from entry (0.6 × ATR). A tighter stop would likely be hit by normal price noise.`,
      bn: `জোনটা সরু, তাই স্টপ এন্ট্রি থেকে ${p(risk)} দূরে রাখা হয়েছে (ATR এর 0.6 গুণ)। এর চেয়ে কাছে রাখলে স্বাভাবিক ওঠানামাতেই স্টপ লেগে যেতে পারে।`,
      hi: `ज़ोन पतला है, इसलिए स्टॉप एंट्री से ${p(risk)} दूर रखा गया है (ATR का 0.6 गुना)। इससे पास रखने पर सामान्य उतार-चढ़ाव में ही स्टॉप लग सकता है।`,
    },
    flip: {
      en: `One risk unit (${p(risk)}) from entry, the same size as the main idea's risk.`,
      bn: `এন্ট্রি থেকে মূল আইডিয়ার সমান রিস্ক (${p(risk)}) দূরে।`,
      hi: `एंट्री से उतनी ही दूरी (${p(risk)}) पर, जितना मुख्य आइडिया का रिस्क है।`,
    },
  }[basis][l];
  rows.push({ k: 'sl', label: ui(l, 'sl'), price: p(i.sl), text: sl });

  // Targets
  i.tps.forEach((t, k) => {
    const fixed = /^\d+(\.\d+)?R$/.test(t.why);
    const text = fixed ? {
      en: `No clear level here, so this is a fixed target at ${t.r} times the risk.`,
      bn: `এখানে পরিষ্কার কোনো লেভেল নেই, তাই রিস্কের ${t.r} গুণে একটা নির্দিষ্ট টার্গেট।`,
      hi: `यहाँ कोई साफ़ लेवल नहीं है, इसलिए रिस्क के ${t.r} गुना पर एक तय टार्गेट है।`,
    }[l] : {
      en: `${t.why}: many traders keep their stops ${L ? 'above' : 'below'} it, so price is often drawn there (${t.r}R).`,
      bn: `${nameOf(t.why, 'bn')}: অনেক ট্রেডারের স্টপ এর ${L ? 'উপরে' : 'নিচে'} থাকে, তাই দাম প্রায়ই এই লেভেলের দিকে টান খায় (${t.r}R)।`,
      hi: `${nameOf(t.why, 'hi')}: कई ट्रेडर्स के स्टॉप इसके ${L ? 'ऊपर' : 'नीचे'} होते हैं, इसलिए कीमत अक्सर इस लेवल की ओर खिंचती है (${t.r}R)।`,
    }[l];
    rows.push({ k: 'tp', label: `TP${k + 1}`, price: p(t.p), text });
  });

  // Plan
  const t1 = i.tps[0], tN = i.tps[i.tps.length - 1], g1 = p(Math.abs(t1.p - i.entry)), gN = p(Math.abs(tN.p - i.entry));
  rows.push({ k: 'plan', label: ui(l, 'plan'), text: {
    en: `Risk ${p(risk)} to make ${g1} at TP1 (1:${t1.r}) or ${gN} at TP${i.tps.length} (1:${tN.r}). A common way to manage it: take some profit at TP1 and move the stop to entry. Practise on demo and risk 1% or less per trade.`,
    bn: `রিস্ক ${p(risk)}, TP1 এ লাভ ${g1} (1:${t1.r}), TP${i.tps.length} এ ${gN} (1:${tN.r})। অনেকে TP1 এ কিছু প্রফিট নিয়ে স্টপ এন্ট্রিতে সরিয়ে দেয়। আগে ডেমোতে প্র্যাকটিস করুন, প্রতি ট্রেডে 1% বা তার কম রিস্ক নিন।`,
    hi: `रिस्क ${p(risk)}, TP1 पर मुनाफ़ा ${g1} (1:${t1.r}), TP${i.tps.length} पर ${gN} (1:${tN.r})। कई लोग TP1 पर कुछ प्रॉफ़िट लेकर स्टॉप को एंट्री पर ले आते हैं। पहले डेमो पर प्रैक्टिस करें और हर ट्रेड में 1% या उससे कम रिस्क लें।`,
  }[l] });
  return rows;
}

/** The explanation as one spoken paragraph. */
export function explainSpoken(a: Analysis, i: Idea, l: CpLang): string {
  const dir = { en: i.dir === 'long' ? 'Long' : 'Short', bn: i.dir === 'long' ? 'লং' : 'শর্ট', hi: i.dir === 'long' ? 'लॉन्ग' : 'शॉर्ट' }[l];
  const head = { en: `${dir} idea on ${symName(a, l)}.`, bn: `${symName(a, l)} এ ${dir} আইডিয়া।`, hi: `${symName(a, l)} पर ${dir} आइडिया।` }[l];
  return [head, ...explain(a, i, l).map((r) => `${r.label}${r.price ? ' ' + r.price : ''}. ${r.text}`)].join(' ');
}

const waitText = (a: Analysis, l: CpLang) => {
  if (l === 'en') return a.wait;
  const m = a.wait.match(/^Bias is (long|short)/);
  if (m) return l === 'bn'
    ? `বায়াস ${m[1] === 'long' ? 'উপরের' : 'নিচের'} দিকে, কিন্তু দামের কাছে পরিষ্কার কোনো ${m[1] === 'long' ? 'ডিমান্ড' : 'সাপ্লাই'} জোন নেই। জোনে পুলব্যাকের অপেক্ষা করছি।`
    : `बायस ${m[1] === 'long' ? 'ऊपर' : 'नीचे'} की ओर है, लेकिन कीमत के पास कोई साफ़ ${m[1] === 'long' ? 'डिमांड' : 'सप्लाई'} ज़ोन नहीं है। ज़ोन में पुलबैक का इंतज़ार कर रहा हूँ।`;
  return l === 'bn' ? 'টাইমফ্রেমগুলো একমত না, তাই এখন কোনো আইডিয়া নেই। স্ট্রাকচার মিলে যাওয়ার অপেক্ষা করছি।' : 'टाइमफ्रेम आपस में सहमत नहीं हैं, इसलिए अभी कोई आइडिया नहीं है। स्ट्रक्चर मिलने का इंतज़ार कर रहा हूँ।';
};

/** The automatic spoken update in the chosen language. */
export function spokenIn(a: Analysis, l: CpLang, prevKey?: string | null): string {
  if (l === 'en') return spoken(a, prevKey);
  const p = (n: number) => fmt(n, a.dp), i = a.idea, out: string[] = [], bn = l === 'bn';
  if (prevKey !== undefined && prevKey !== (i?.key ?? null)) out.push(i ? (prevKey ? (bn ? 'আপডেট: আইডিয়া বদলেছে।' : 'अपडेट: आइडिया बदल गया है।') : (bn ? 'নতুন আইডিয়া।' : 'नया आइडिया।')) : prevKey ? (bn ? 'আপডেট: আগের আইডিয়া বাতিল।' : 'अपडेट: पिछला आइडिया रद्द।') : '');
  out.push(bn ? `${symName(a, l)} এখন ${p(a.price)}।` : `${symName(a, l)} अभी ${p(a.price)} पर है।`);
  if (i) {
    const L = i.dir === 'long', n = a.mtf.filter((b) => b.bias === (L ? 'bull' : 'bear')).length;
    out.push(bn ? `${a.tf} চার্টে ${L ? 'লং' : 'শর্ট'} আইডিয়া। 4টার মধ্যে ${n}টা টাইমফ্রেম ${L ? 'উপরের' : 'নিচের'} দিকে দেখাচ্ছে।` : `${a.tf} चार्ट पर ${L ? 'लॉन्ग' : 'शॉर्ट'} आइडिया। 4 में से ${n} टाइमफ्रेम ${L ? 'ऊपर' : 'नीचे'} की ओर इशारा कर रहे हैं।`);
    const tps = i.tps.map((t) => p(t.p)).join(', ');
    out.push(bn ? `এন্ট্রি জোন ${p(i.entryBot)} থেকে ${p(i.entryTop)}, স্টপ ${p(i.sl)}, টার্গেট ${tps}।` : `एंट्री ज़ोन ${p(i.entryBot)} से ${p(i.entryTop)}, स्टॉप ${p(i.sl)}, टार्गेट ${tps}।`);
    out.push(i.status === 'in zone' ? (bn ? 'দাম এখন এন্ট্রি জোনের ভেতরে।' : 'कीमत अभी एंट्री ज़ोन के अंदर है।')
      : i.status === 'invalid' ? (bn ? 'দাম স্টপ পার হয়ে গেছে, তাই এই আইডিয়া আর কার্যকর না।' : 'कीमत स्टॉप के पार चली गई है, इसलिए यह आइडिया अब मान्य नहीं है।')
      : (bn ? 'দাম জোনে আসার অপেক্ষা করছি।' : 'कीमत के ज़ोन तक आने का इंतज़ार कर रहा हूँ।'));
  } else out.push(waitText(a, l));
  if (a.nextEvent && a.nextEvent.t - a.now < 3600 && a.nextEvent.t > a.now) {
    const mins = Math.round((a.nextEvent.t - a.now) / 60);
    out.push(bn ? `${a.nextEvent.title} আসছে ${mins} মিনিট পর, তাই দ্রুত মুভ হতে পারে।` : `${a.nextEvent.title} ${mins} मिनट में आने वाला है, इसलिए तेज़ मूव हो सकता है।`);
  }
  out.push(bn ? 'এটা শুধু অ্যানালাইসিস। ডেমো অ্যাকাউন্টে প্র্যাকটিস করুন।' : 'यह सिर्फ़ एनालिसिस है। डेमो अकाउंट पर प्रैक्टिस करें।');
  return out.filter(Boolean).join(' ');
}

/** Text tidied for speech: no thousands separators, dashes read as "to". */
export function forSpeech(text: string, l: CpLang): string {
  const to = { en: ' to ', bn: ' থেকে ', hi: ' से ' }[l];
  return text.replace(/(\d)–(\d)/g, `$1${to}$2`).replace(/–/g, to).replace(/(\d),(\d{3})/g, '$1$2').replace(/\s+/g, ' ').trim();
}

/** The language line for the AI's answers. */
export const aiLangRule = (l: CpLang) => ({
  en: 'Speak in plain English, like a calm analyst',
  bn: 'Answer in natural, everyday Bangla written in Bangla script (বাংলা), like a calm analyst; keep common trading words such as stop loss, order block and FVG as traders say them, and write prices in English digits',
  hi: 'Answer in natural, everyday Hindi written in Devanagari (हिन्दी), like a calm analyst; keep common trading words such as stop loss, order block and FVG as traders say them, and write prices in English digits',
}[l]);
