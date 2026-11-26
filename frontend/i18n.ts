import type { Action, AirData, Profile } from './air';

export type Lang = 'en' | 'hi';

export const copy = {
  en: {
    tagline: 'A little better, every day.',
    navLabel: 'YOUR CLEAN-AIR COMPANION',
    nav: {
      overview: 'Overview',
      plan: 'My daily plan',
      indoor: 'Indoor air',
      impact: 'My impact',
      community: 'Community',
      resources: 'Learn & resources',
      household: 'My household',
    },
    headings: {
      overview: ['Small steps. Cleaner days.', 'A little awareness for your family. A little kindness for the planet.'],
      plan: ['A better day starts here.', 'Simple, realistic actions that fit your family and your day.'],
      indoor: ['Make home your breathing room.', 'Practical ways to reduce the pollution you bring indoors.'],
      impact: ['Your choices have a ripple effect.', 'See how everyday changes can lighten your footprint.'],
      community: ['Cleaner air is a shared journey.', 'Start small, invite a neighbor, and build a healthier everyday.'],
      resources: ['A little knowledge goes a long way.', 'Trusted guidance to help you make informed choices.'],
    },
    personalize: 'Personalize my day',
    downloadPlan: 'Download my plan',
    printPlan: 'Print plan',
    copyBrief: 'Copy family brief',
    airEyebrow: 'THE AIR AROUND YOU',
    getLatest: 'Get latest',
    updating: 'Updating…',
    changePlace: 'Change place',
    quickChecksTitle: 'Check an activity right now',
    savedCompareTitle: 'Home, school & saved places',
    compareAll: 'Compare live air',
    showMap: 'Show map',
    hideMap: 'Hide map',
    comfortTitle: 'How did the air feel today?',
    comfortSubtitle: 'Saved privately on this device alongside modeled AQI.',
    filterTitle: 'HEPA filter check tracker',
  },
  hi: {
    tagline: 'हर दिन थोड़ा बेहतर।',
    navLabel: 'आपका स्वच्छ-वायु साथी',
    nav: {
      overview: 'मुख्य पृष्ठ',
      plan: 'दैनिक योजना',
      indoor: 'घर की हवा',
      impact: 'मेरा प्रभाव',
      community: 'समुदाय',
      resources: 'जानकारी और स्रोत',
      household: 'मेरा परिवार',
    },
    headings: {
      overview: ['छोटे कदम। साफ दिन।', 'आपके परिवार की सेहत और पर्यावरण के लिए रोज़मर्रा के आसान उपाय।'],
      plan: ['बेहतर दिन की शुरुआत यहाँ से।', 'आपके परिवार और दिनचर्या के अनुकूल व्यावहारिक कदम।'],
      indoor: ['घर को बनाएं साफ हवा की जगह।', 'घर के भीतर प्रदूषण कम करने के आसान तरीके।'],
      impact: ['आपकी पसंद का बड़ा असर।', 'देखें कि छोटे बदलाव आपका कार्बन फुटप्रिंट कैसे कम करते हैं।'],
      community: ['स्वच्छ हवा की साझा यात्रा।', 'छोटी शुरुआत करें और पड़ोसियों को भी जोड़ें।'],
      resources: ['सही जानकारी से बेहतर फैसले।', 'विश्वसनीय स्रोतों पर आधारित मार्गदर्शन।'],
    },
    personalize: 'दिन की योजना बदलें',
    downloadPlan: 'योजना डाउनलोड करें',
    printPlan: 'प्रिंट करें',
    copyBrief: 'परिवार सारांश कॉपी करें',
    airEyebrow: 'आपके आसपास की हवा',
    getLatest: 'ताज़ा अनुमान लें',
    updating: 'अपडेट हो रहा है…',
    changePlace: 'स्थान बदलें',
    quickChecksTitle: 'अभी किसी गतिविधि की जांच करें',
    savedCompareTitle: 'घर, स्कूल और सहेजे गए स्थान',
    compareAll: 'सभी की तुलना करें',
    showMap: 'नक्शा दिखाएं',
    hideMap: 'नक्शा छुपाएं',
    comfortTitle: 'आज हवा कैसी महसूस हुई?',
    comfortSubtitle: 'केवल इस डिवाइस पर निजी रूप से सहेजा गया।',
    filterTitle: 'HEPA फ़िल्टर जांच ट्रैकर',
  },
} as const;

export function formatFamilyBrief(
  lang: Lang,
  cityLabel: string,
  air: AirData,
  categoryName: string,
  actions: Action[],
  profile: Profile,
  bestWindow: { start: string; end: string; avg: number } | null
): string {
  const sourceNote =
    air.source === 'sample'
      ? lang === 'hi'
        ? 'नमूना परिदृश्य (ताज़ा स्थिति नहीं)'
        : 'Illustrative sample (not current conditions)'
      : air.source === 'model'
        ? lang === 'hi'
          ? 'CAMS मॉडल अनुमान'
          : 'CAMS area model estimate'
        : lang === 'hi'
          ? 'ताज़ा डेटा उपलब्ध नहीं'
          : 'Current reading unavailable';
  const header =
    lang === 'hi'
      ? `🌿 Breathe परिवार अपडेट · ${cityLabel}\nहवा: ${air.aqi ?? '—'} US AQI (${categoryName}) · ${sourceNote}`
      : `🌿 Breathe Family Brief · ${cityLabel}\nAir: ${air.aqi ?? '—'} US AQI (${categoryName}) · ${sourceNote}`;
  const weatherLine = air.weather?.summary ? `\n${lang === 'hi' ? 'मौसम' : 'Weather'}: ${air.weather.summary}` : '';
  const winLine = bestWindow
    ? `\n${lang === 'hi' ? 'सबसे कम AQI समय' : 'Cleaner forecast window'}: ${bestWindow.start}–${bestWindow.end} (~${bestWindow.avg} US AQI)`
    : '';
  const steps = actions.map((a, idx) => `${idx + 1}. ${a.title} — ${a.description}`).join('\n');
  const foot =
    lang === 'hi'
      ? `परिवार (${profile.members} सदस्य) · बाहर जाने से पहले स्थानीय सलाह अवश्य देखें।`
      : `Household (${profile.members} people) · Check local authority advisories before heading out.`;
  return `${header}${weatherLine}${winLine}\n\n${steps}\n\n${foot}`;
}
