import { DEMO_STATIONS, DEMO_TRAINS, findStationByCode } from '../data/sampleRailways.ts';
import type {
  AssistantContextPayload,
  AssistantResponsePayload,
  JourneyDraft,
  LanguageCode,
} from './types.ts';

function normalizeText(input: string): string {
  return input.toLowerCase().trim().replace(/[?!.,।]/g, ' ').replace(/\s+/g, ' ');
}

function detectStationsInOrder(text: string): string[] {
  const normalized = normalizeText(text);
  const hits: { code: string; index: number }[] = [];

  for (const station of DEMO_STATIONS) {
    for (const alias of station.aliases) {
      const target = alias.toLowerCase();
      let startIdx = 0;
      while (startIdx < normalized.length) {
        const found = normalized.indexOf(target, startIdx);
        if (found === -1) break;
        hits.push({ code: station.code, index: found });
        startIdx = found + target.length;
      }
    }
  }

  hits.sort((a, b) => a.index - b.index);
  // Collapse overlapping alias hits near the same character position
  const collapsed: string[] = [];
  let lastIndex = -10;
  for (const h of hits) {
    if (h.index - lastIndex > 3 || collapsed[collapsed.length - 1] !== h.code) {
      collapsed.push(h.code);
      lastIndex = h.index;
    }
  }
  return collapsed;
}

function detectDatePhrase(text: string, lang: LanguageCode): string | null {
  const n = normalizeText(text);

  if (/\b(today|aaj|आज|indru|inniku|இன்று|இன்னைக்கு)\b/i.test(n) || n.includes('आज') || n.includes('இன்று')) {
    return lang === 'hi' ? 'आज' : lang === 'ta' ? 'இன்று' : 'Today';
  }
  if (
    /\b(tomorrow|kal|कल|nalaiku|nalai|naalai|நாளை|நாளைக்கு)\b/i.test(n) ||
    n.includes('कल') ||
    n.includes('நாளை')
  ) {
    return lang === 'hi' ? 'कल' : lang === 'ta' ? 'நாளை' : 'Tomorrow';
  }
  if (
    /\b(day after|parso|परसों|naalai marunaal|நாளை மறுநாள்)\b/i.test(n) ||
    n.includes('परसों') ||
    n.includes('நாளை மறுநாள்')
  ) {
    return lang === 'hi'
      ? 'परसों'
      : lang === 'ta'
        ? 'நாளை மறுநாள்'
        : 'Day after tomorrow';
  }

  const weekdayMatch = n.match(
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend|next week)\b/i,
  );
  if (weekdayMatch) {
    const w = weekdayMatch[1];
    return w.charAt(0).toUpperCase() + w.slice(1);
  }

  const dateMatch = text.match(/\b(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)\b/);
  if (dateMatch) {
    return dateMatch[1];
  }

  return null;
}

function getStationDisplayName(code: string, lang: LanguageCode): string {
  const s = findStationByCode(code);
  if (!s) return code;
  return s.localizedNames[lang] || s.name;
}

function buildAskSourceMessage(lang: LanguageCode): string {
  if (lang === 'hi') {
    return 'ज़रूर! आप किस स्टेशन से यात्रा शुरू कर रहे हैं? उदाहरण के लिए चेन्नई, दिल्ली, मुंबई या बेंगलुरु।';
  }
  if (lang === 'ta') {
    return 'நிச்சயமாக! நீங்கள் எந்த நிலையத்திலிருந்து பயணத்தைத் தொடங்குகிறீர்கள்? உதாரணமாக சென்னை, பெங்களூரு அல்லது மதுரை.';
  }
  return 'Sure! Which station are you starting from? For example: Chennai Central, New Delhi, or Mumbai.';
}

function buildAskDestinationMessage(lang: LanguageCode, sourceName: string): string {
  if (lang === 'hi') {
    return `ठीक है, ${sourceName} से यात्रा शुरू होगी। आप किस स्टेशन तक जाना चाहते हैं?`;
  }
  if (lang === 'ta') {
    return `சரி, ${sourceName} நிலையத்திலிருந்து புறப்படுகிறீர்கள். நீங்கள் எந்த நிலையத்திற்குச் செல்ல வேண்டும்?`;
  }
  return `Got it, starting from ${sourceName}. Which destination station are you travelling to?`;
}

function buildAskDateMessage(lang: LanguageCode, srcName: string, dstName: string): string {
  if (lang === 'hi') {
    return `बढ़िया! ${srcName} से ${dstName} के लिए आप किस दिन यात्रा करना चाहते हैं? जैसे आज या कल।`;
  }
  if (lang === 'ta') {
    return `நன்று! ${srcName} முதல் ${dstName} வரை எப்போது பயணம் செய்ய விரும்புகிறீர்கள்? உதாரணமாக இன்று அல்லது நாளை.`;
  }
  return `Great! When would you like to travel from ${srcName} to ${dstName}? For example, today or tomorrow.`;
}

function buildConfirmReadyMessage(
  lang: LanguageCode,
  srcName: string,
  dstName: string,
  date: string,
): string {
  if (lang === 'hi') {
    return `मैंने आपकी यात्रा विवरण तैयार कर लिए हैं: ${srcName} से ${dstName}, ${date}। कृपया नीचे दिए कार्ड में विवरण की पुष्टि करें।`;
  }
  if (lang === 'ta') {
    return `உங்கள் பயண விவரங்களைத் தயார் செய்துவிட்டேன்: ${srcName} முதல் ${dstName}, ${date}. கீழே உள்ள அட்டையில் உறுதிப்படுத்தவும்.`;
  }
  return `I have prepared your journey from ${srcName} to ${dstName} for ${date}. Please confirm or edit the details in the card below.`;
}

function matchPassengerFaqOrTopic(
  n: string,
  lang: LanguageCode,
  selectedTrainName: string | null,
  activePlatform: string | null,
): { reply: string; openHelpSection?: boolean } | null {
  // Luggage / Baggage / Cloakroom / Porter
  if (
    /\b(luggage|baggage|bag|bags|suitcase|cloak|locker|porter|coolie|saman|saamaan)\b/i.test(n) ||
    n.includes('सामान') ||
    n.includes('बैग') ||
    n.includes('कुली') ||
    n.includes('சாமான்') ||
    n.includes('பை') ||
    n.includes('லக்கேஜ்')
  ) {
    return {
      reply:
        lang === 'hi'
          ? 'स्टेशन के मुख्य प्रवेश द्वार के पास लाइसेंस प्राप्त कुली और बैगेज स्कैनर उपलब्ध रहते हैं। यदि आपकी ट्रेन में समय है, तो आप सुरक्षित लॉकर या क्लोकरूम में अपना सामान रख सकते हैं और भारी बैग के लिए लिफ्ट या रैंप का उपयोग करें।'
          : lang === 'ta'
            ? 'நிலையத்தின் முதன்மை நுழைவாயிலில் உரிமம் பெற்ற சுமை தூக்குபவர்கள் மற்றும் பாதுகாப்பு சோதனை உள்ளது. உங்கள் ரயிலுக்கு நேரம் இருந்தால், பாதுகாப்பான அறையில் சாமான்களை வைக்கலாம். பெரிய பைகளுடன் செல்ல லிஃப்ட் அல்லது சாய்வுதளத்தைப் பயன்படுத்தவும்.'
            : 'Licensed porters and baggage screening are near the main entrance, and stations provide cloakrooms for temporary luggage storage. Keep valuables in a small hand bag and use the central lift or ramp with heavy bags.',
    };
  }

  // Food / Drinking water / Catering
  if (
    /\b(food|water|drink|drinking|canteen|tea|coffee|snack|meal|breakfast|lunch|dinner|hungry|thirsty|saapadu|sappadu|tanni|thanni|khana|paani)\b/i.test(
      n,
    ) ||
    n.includes('खाना') ||
    n.includes('भोजन') ||
    n.includes('पानी') ||
    n.includes('चाय') ||
    n.includes('உணவு') ||
    n.includes('சாப்பாடு') ||
    n.includes('தண்ணீர்') ||
    n.includes('குடிநீர்')
  ) {
    return {
      reply:
        lang === 'hi'
          ? 'मुख्य कॉनकोर्स और हर प्रमुख प्लेटफॉर्म पर स्वच्छ पेयजल नल और अधिकृत खानपान स्टॉल उपलब्ध होते हैं। यात्रा से पहले पानी की बोतल भर लें और जरूरत हो तो पैंट्री या अधिकृत विक्रेता से ताज़ा भोजन लें।'
          : lang === 'ta'
            ? 'முதன்மை மண்டபம் மற்றும் முக்கிய பிளாட்பார்ம்களில் குடிநீர் குழாய்களும் அங்கீகரிக்கப்பட்ட உணவுக் கடைகளும் உள்ளன. ரயிலில் ஏறுவதற்கு முன் குடிநீர் பாட்டிலை நிரப்பிக்கொள்ளுங்கள்.'
            : 'Clean drinking-water booths and authorized refreshment stalls are located along the main concourse and major platforms. Filling a reusable water bottle before boarding and buying from official station stalls is safest.',
    };
  }

  // Toilets / Waiting rooms / Restrooms
  if (
    /\b(toilet|washroom|restroom|bathroom|waiting room|waiting hall|retiring room|lounge|sit|bench|rest)\b/i.test(
      n,
    ) ||
    n.includes('शौचालय') ||
    n.includes('प्रतीक्षालय') ||
    n.includes('बैठने') ||
    n.includes('கழிப்பறை') ||
    n.includes('காத்திருப்பு') ||
    n.includes('ஓய்வு')
  ) {
    return {
      reply:
        lang === 'hi'
          ? 'मुख्य कॉनकोर्स और बड़े प्लेटफॉर्म पर यात्री प्रतीक्षालय और शौचालय के स्पष्ट संकेतक लगे होते हैं। अपना टिकट साथ रखने पर आप शांत प्रतीक्षालय में आराम से बैठ सकते हैं।'
          : lang === 'ta'
            ? 'முதன்மை மண்டபத்திலும் பெரிய பிளாட்பார்ம்களிலும் பயணிகள் காத்திருப்பு அறையும் கழிப்பறை வசதிகளும் உள்ளன. உங்கள் டிக்கெட்டைக் காண்பித்து அமைதியான காத்திருப்பு அறையில் ஓய்வெடுக்கலாம்.'
            : 'Waiting halls, retiring lounges, and washrooms are clearly marked off the main concourse and major platforms. Keep your ticket handy to enter reserved waiting halls comfortably before your train arrives.',
    };
  }

  // Senior citizens / Accessibility / Wheelchair / Lift / Ramp
  if (
    /\b(wheelchair|ramp|lift|elevator|escalator|senior|elderly|old|disabled|battery car|buggy|access)\b/i.test(
      n,
    ) ||
    n.includes('व्हीलचेयर') ||
    n.includes('लिफ्ट') ||
    n.includes('वरिष्ठ') ||
    n.includes('बुजुर्ग') ||
    n.includes('சக்கர நாற்காலி') ||
    n.includes('லிஃப்ட்') ||
    n.includes('மூத்த') ||
    n.includes('வயதான')
  ) {
    return {
      reply:
        lang === 'hi'
          ? 'वरिष्ठ नागरिकों और सहायता की आवश्यकता वाले यात्रियों के लिए मुख्य द्वार पर "मे आई हेल्प यू" बूथ पर व्हीलचेयर और बैटरी कार की सुविधा मिलती है। प्लेटफॉर्म बदलने के लिए सीढ़ियों के बजाय लिफ्ट या रैंप का उपयोग करें।'
          : lang === 'ta'
            ? 'மூத்த குடிமக்கள் மற்றும் உதவி தேவைப்படும் பயணிகளுக்கு முதன்மை நுழைவாயிலில் உள்ள உதவி மையத்தில் சக்கர நாற்காலி மற்றும் பேட்டரி வண்டி வசதி கிடைக்கும். படிகளுக்குப் பதிலாக லிஃப்ட் அல்லது சாய்வுதளத்தைப் பயன்படுத்தவும்.'
            : 'Wheelchairs and battery-operated carts for senior citizens are arranged at the Passenger Assistance or May I Help You booth near the main entrance. Use lifts and ramps instead of stairs when moving between platforms.',
      openHelpSection: true,
    };
  }

  // Ticket / PNR / ID / Reservation / General / Tatkal / Cancel / Refund
  if (
    /\b(pnr|id|aadhaar|passport|ticket|tatkal|rac|waitlist|waiting list|cancel|refund|book|booking|unreserved|counter|chart)\b/i.test(
      n,
    ) ||
    n.includes('टिकट') ||
    n.includes('पहचान') ||
    n.includes('पीएनआर') ||
    n.includes('बुकिंग') ||
    n.includes('रद्द') ||
    n.includes('டிக்கெட்') ||
    n.includes('முன்பதிவு') ||
    n.includes('அடையாள') ||
    n.includes('ரத்து')
  ) {
    return {
      reply:
        lang === 'hi'
          ? 'यात्रा के समय अपना मान्य टिकट और मूल फोटो पहचान पत्र साथ रखें। रेलसखी एक मार्गदर्शक साथी है और सीधे टिकट बुक या रद्द नहीं करती — आरक्षण या रिफंड के लिए आधिकारिक रेलवे काउंटर या पोर्टल का उपयोग करें।'
          : lang === 'ta'
            ? 'பயணத்தின் போது உங்கள் செல்லுபடியாகும் டிக்கெட் மற்றும் அசல் புகைப்பட அடையாள அட்டையை வைத்திருங்கள். ரயில்சகி வழிகாட்டல் மட்டுமே தரும்; முன்பதிவு அல்லது டிக்கெட் ரத்து செய்ய அதிகாரப்பூர்வ ரயில்வே மையம் அல்லது இணையதளத்தைப் பயன்படுத்தவும்.'
            : 'Always carry your valid ticket and an original government photo ID while travelling. RailSakhi provides calm guidance only and does not book, cancel, or modify tickets — please use official railway counters or authorized portals for ticket services.',
    };
  }

  // Delay / Early arrival / Running status / Schedule
  if (
    /\b(delay|delayed|late|running|status|early|before|how early|arrive early|schedule)\b/i.test(
      n,
    ) ||
    n.includes('देर') ||
    n.includes('लेट') ||
    n.includes('कितनी पहले') ||
    n.includes('தாமதம்') ||
    n.includes('முன்கூட்டியே') ||
    n.includes('எவ்வளவு நேரம்')
  ) {
    return {
      reply:
        lang === 'hi'
          ? 'सुविधा के लिए प्रस्थान से कम से कम 30 से 45 मिनट पहले स्टेशन पहुंचना सुरक्षित रहता है। यह ऐप डेमो डेटा दिखाता है, इसलिए वास्तविक देरी या रनिंग स्टेटस के लिए स्टेशन के इलेक्ट्रॉनिक बोर्ड या आधिकारिक पूछताछ काउंटर पर जांच करें।'
          : lang === 'ta'
            ? 'ரயில் புறப்படுவதற்கு குறைந்தது 30 முதல் 45 நிமிடங்களுக்கு முன் நிலையத்திற்கு வருவது பாதுகாப்பானது. இது மாதிரித் தரவு என்பதால், நேரடி தாமதம் அல்லது ரயில் நிலை அறிய நிலையப் பலகை அல்லது விசாரணை மையத்தைச் சரிபார்க்கவும்.'
            : 'Arriving 30 to 45 minutes before departure keeps boarding calm and unhurried. Since RailSakhi uses demonstration schedules here, please check the station LED display boards or official railway enquiry for live delay updates.',
    };
  }

  // Coach position / Classes / Seat / Berth
  if (
    /\b(coach|compartment|seat|berth|sleeper|ac|chair car|ladies|general coach|where is my coach)\b/i.test(
      n,
    ) ||
    n.includes('कोच') ||
    n.includes('सीट') ||
    n.includes('बर्थ') ||
    n.includes('பெட்டி') ||
    n.includes('இருக்கை')
  ) {
    const extra =
      selectedTrainName && activePlatform
        ? lang === 'hi'
          ? ` आपकी डेमो ट्रेन ${selectedTrainName} अभी प्लेटफॉर्म ${activePlatform} पर है।`
          : lang === 'ta'
            ? ` உங்கள் மாதிரி ரயில் ${selectedTrainName} தற்போது பிளாட்பார்ம் எண் ${activePlatform} இல் உள்ளது.`
            : ` Your selected train ${selectedTrainName} is at Demonstration Platform ${activePlatform}.`
        : '';
    return {
      reply:
        lang === 'hi'
          ? `प्लेटफॉर्म पर ऊपर लगे छोटे डिजिटल कोच इंडिकेटर बोर्ड दिखाते हैं कि कौन-सा कोच कहाँ रुकेगा।${extra} अपने कोच नंबर को इंडिकेटर से मिलाकर वहीं खड़े रहें।`
          : lang === 'ta'
            ? `பிளாட்பார்மில் மேலே உள்ள சிறிய டிஜிட்டல் பலகைகள் எந்தப் பெட்டி எங்கே நிற்கும் என்பதைக் காட்டும்.${extra} உங்கள் பெட்டி எண்ணைப் பார்த்து அந்தப் பகுதியில் அமைதியாகக் காத்திருங்கள்.`
            : `Overhead digital coach position boards along the platform show exactly where each coach will stop.${extra} Match your coach number on the indicator and wait calmly near that marker.`,
    };
  }

  // Safety / Medical / Police / RPF / Lost & Found
  if (
    /\b(safe|safety|police|rpf|security|lost|theft|stolen|doctor|medical|sick|unwell|first aid|medicine|emergency|ambulance)\b/i.test(
      n,
    ) ||
    n.includes('सुरक्षा') ||
    n.includes('पुलिस') ||
    n.includes('डॉक्टर') ||
    n.includes('तबीयत') ||
    n.includes('खो गया') ||
    n.includes('பாதுகாப்பு') ||
    n.includes('காவல்') ||
    n.includes('மருத்துவ') ||
    n.includes('உடல்நிலை') ||
    n.includes('தொலைந்து')
  ) {
    return {
      reply:
        lang === 'hi'
          ? 'यदि आप अस्वस्थ महसूस करें, कोई वस्तु खो जाए, या सुरक्षा सहायता चाहिए हो, तो तुरंत वर्दीधारी रेलवे पुलिस (RPF), टीटीई या स्टेशन मास्टर कार्यालय से संपर्क करें। मैंने नीचे स्मार्ट सहायता और सुरक्षा अनुभाग भी खोल दिया है।'
          : lang === 'ta'
            ? 'உடல்நிலை சரியில்லாமலோ, பொருள் தொலைந்தாலோ அல்லது பாதுகாப்பு உதவி தேவைப்பட்டாலோ உடனடியாக ரயில்வே காவலர்கள், டிக்கெட் பரிசோதகர் அல்லது நிலைய அதிகாரியை அணுகவும். கீழே பாதுகாப்பு வழிகாட்டல் பகுதியையும் திறந்துள்ளேன்.'
            : 'If you feel unwell, lose an item, or need security support, alert uniformed railway police, the Ticket Examiner, or the Station Master office immediately. I have also opened the Smart Help and Safety section below.',
      openHelpSection: true,
    };
  }

  // Identity / Capabilities / Thank you / How does it work
  if (
    /\b(who are you|what can you do|how do you work|capabilities|features|railsakhi|sakhi|thank|thanks|thank you|bye|goodbye|nandri|dhanyawad|shukriya)\b/i.test(
      n,
    ) ||
    n.includes('धन्यवाद') ||
    n.includes('शुक्रिया') ||
    n.includes('कौन') ||
    n.includes('क्या कर सकती') ||
    n.includes('நன்றி') ||
    n.includes('யார்') ||
    n.includes('என்ன செய்ய')
  ) {
    const isThanks =
      /\b(thank|thanks|nandri|dhanyawad|shukriya|bye)\b/i.test(n) ||
      n.includes('धन्यवाद') ||
      n.includes('शुक्रिया') ||
      n.includes('நன்றி');

    if (isThanks) {
      return {
        reply:
          lang === 'hi'
            ? 'आपका स्वागत है! आपकी यात्रा सुरक्षित और सुखद हो। यदि आपको प्लेटफॉर्म, ट्रेन या स्टेशन के बारे में कुछ और पूछना हो तो कभी भी बोलें।'
            : lang === 'ta'
              ? 'மகிழ்ச்சி! உங்கள் பயணம் பாதுகாப்பாகவும் இனிமையாகவும் அமைய வாழ்த்துகள். பிளாட்பார்ம் அல்லது ரயில் குறித்து வேறு எதுவும் கேட்க வேண்டுமானால் தயங்காமல் கேளுங்கள்.'
              : 'You are most welcome! Wishing you a safe, calm journey. Ask me anytime if you need platform directions, coach help, or another question.',
      };
    }

    return {
      reply:
        lang === 'hi'
          ? 'मैं रेलसखी हूँ — आपकी बहुभाषी यात्रा साथी। मैं अंग्रेजी, हिंदी और तमिल में आपकी यात्रा योजना, प्लेटफॉर्म मार्गदर्शन, ट्रेन छूटने पर सहायता और स्टेशन से जुड़े हर सवाल का शांत उत्तर दे सकती हूँ।'
          : lang === 'ta'
            ? 'நான் ரயில்சகி — உங்கள் பன்மொழி பயணத் தோழி. தமிழ், இந்தி மற்றும் ஆங்கிலத்தில் பயணத் திட்டமிடல், பிளாட்பார்ம் வழிகாட்டல், ரயில் தவறினால் உதவுதல் மற்றும் நிலையம் தொடர்பான அனைத்து கேள்விகளுக்கும் பதிலளிப்பேன்.'
            : 'I am RailSakhi, your multilingual railway companion. I can plan demonstration routes, guide you to your platform and coach, help if you miss a train, and answer any station or travel question in English, Hindi, or Tamil.',
    };
  }

  return null;
}

export function processLocalAssistantInput(
  rawText: string,
  lang: LanguageCode,
  context: AssistantContextPayload,
  aiAvailable = false,
): AssistantResponsePayload {
  const text = rawText.trim();
  const n = normalizeText(text);
  const currentDraft: JourneyDraft = { ...context.draft };
  const selectedTrain = context.selectedTrainId
    ? DEMO_TRAINS.find((t) => t.id === context.selectedTrainId)
    : undefined;
  const activePlatform =
    context.currentPlatform || selectedTrain?.defaultPlatform || null;

  // 1. Repeat previous response
  if (
    /\b(repeat|say again|again|pardon)\b/i.test(n) ||
    n.includes('दोबारा') ||
    n.includes('फिर से') ||
    n.includes('மீண்டும்') ||
    n.includes('மறுபடியும்')
  ) {
    if (context.lastSakhiReply) {
      return {
        reply: context.lastSakhiReply,
        intent: 'repeat',
        updatedDraft: currentDraft,
        awaitingSlot: context.awaitingSlot,
        repeatPrevious: true,
        source: 'local-engine',
        aiAvailable,
      };
    }
  }

  // 2. Missed train intent
  if (
    /\b(miss|missed|chhoot|choot|gayi|thavari|thavarivittathu)\b/i.test(n) ||
    n.includes('छूट') ||
    n.includes('தவறி') ||
    n.includes('தவற')
  ) {
    const srcName = currentDraft.sourceCode
      ? getStationDisplayName(currentDraft.sourceCode, lang)
      : null;
    const dstName = currentDraft.destinationCode
      ? getStationDisplayName(currentDraft.destinationCode, lang)
      : null;

    let reply = '';
    if (lang === 'hi') {
      reply = srcName && dstName
        ? `शांत रहें, चिंता न करें। ${srcName} से ${dstName} की ट्रेन छूटने पर कृपया सुरक्षित स्थान पर बैठें और अपने टिकट के साथ आधिकारिक रेलवे पूछताछ काउंटर या स्टेशन स्टाफ से संपर्क करें। मैंने नीचे डेमो वैकल्पिक ट्रेनें और अगले कदम खोल दिए हैं।`
        : 'शांत रहें, चिंता न करें। कृपया प्लेटफॉर्म किनारे से हटकर सुरक्षित स्थान पर जाएं और अपने टिकट के साथ आधिकारिक रेलवे पूछताछ काउंटर से संपर्क करें। मैंने नीचे सहायक कदम खोल दिए हैं।';
    } else if (lang === 'ta') {
      reply = srcName && dstName
        ? `கவலைப்பட வேண்டாம், அமைதியாக இருங்கள். ${srcName} முதல் ${dstName} ரயிலைத் தவறவிட்டால் பாதுகாப்பான இடத்தில் அமர்ந்து, உங்கள் டிக்கெட்டுடன் அதிகாரப்பூர்வ ரயில்வே விசாரணை மையத்தை அணுகவும். கீழே மாதிரி மாற்று ரயில்களையும் வழிகாட்டுதலையும் திறந்துள்ளேன்.`
        : 'கவலைப்பட வேண்டாம், அமைதியாக இருங்கள். பாதுகாப்பான இடத்திற்குச் சென்று, உங்கள் டிக்கெட்டுடன் அதிகாரப்பூர்வ ரயில்வே விசாரணை மையம் அல்லது ஊழியர்களை அணுகவும்.';
    } else {
      reply = srcName && dstName
        ? `Please stay calm. If you missed your ${srcName} to ${dstName} train, step to a safe seating area and visit the official Railway Enquiry counter or uniformed staff with your ticket. I have opened the calm missed-train guide and demonstration alternatives below.`
        : 'Please stay calm. Move to a safe seating area away from the platform edge and visit the official Railway Enquiry counter or uniformed railway staff with your ticket. I have opened the missed-train guide below.';
    }

    return {
      reply,
      intent: 'missed_train',
      updatedDraft: currentDraft,
      awaitingSlot: context.awaitingSlot,
      openMissedTrainFlow: true,
      source: 'local-engine',
      aiAvailable,
    };
  }

  // 3. Platform query (context-aware)
  if (
    /\b(platform|which platform|pf|platform enna)\b/i.test(n) ||
    n.includes('प्लेटफॉर्म') ||
    n.includes('பிளாட்பார்ம்') ||
    n.includes('நடைமேடை')
  ) {
    if (selectedTrain && activePlatform) {
      const trainLabel = selectedTrain.localizedName[lang] || selectedTrain.name;
      const alertExtra = context.platformAlert
        ? lang === 'hi'
          ? ` ध्यान दें: सिमुलेटेड अपडेट के अनुसार प्लेटफॉर्म ${context.platformAlert.previousPlatform} से बदलकर प्लेटफॉर्म ${activePlatform} हो गया है।`
          : lang === 'ta'
            ? ` கவனம்: மாதிரி அறிவிப்பின்படி பிளாட்பார்ம் எண் ${context.platformAlert.previousPlatform} இலிருந்து எண் ${activePlatform} க்கு மாற்றப்பட்டுள்ளது.`
            : ` Note: a simulated update moved this train from Platform ${context.platformAlert.previousPlatform} to Platform ${activePlatform}.`
        : '';

      const reply =
        lang === 'hi'
          ? `आपकी चुनी हुई डेमो ट्रेन ${trainLabel} (${selectedTrain.trainNumber}) के लिए वर्तमान डेमो प्लेटफॉर्म ${activePlatform} है।${alertExtra} ${selectedTrain.coachGuidance.hi}`
          : lang === 'ta'
            ? `நீங்கள் தேர்ந்தெடுத்த மாதிரி ரயில் ${trainLabel} (${selectedTrain.trainNumber}) தற்போது மாதிரி பிளாட்பார்ம் எண் ${activePlatform} இல் உள்ளது.${alertExtra} ${selectedTrain.coachGuidance.ta}`
            : `Your selected demonstration train ${trainLabel} (${selectedTrain.trainNumber}) is currently at Demonstration Platform ${activePlatform}.${alertExtra} ${selectedTrain.coachGuidance.en}`;

      return {
        reply,
        intent: 'platform_query',
        updatedDraft: currentDraft,
        awaitingSlot: context.awaitingSlot,
        source: 'local-engine',
        aiAvailable,
      };
    }

    const noTrainReply =
      lang === 'hi'
        ? 'कृपया पहले अपनी यात्रा और एक डेमो ट्रेन चुनें, ताकि मैं आपका प्लेटफॉर्म बता सकूँ।'
        : lang === 'ta'
          ? 'முதலில் உங்கள் பயணத்தையும் ஒரு மாதிரி ரயிலையும் தேர்ந்தெடுக்கவும்; பிறகு பிளாட்பார்ம் எண்ணைச் சொல்கிறேன்.'
          : 'Please confirm your journey and select a demonstration train first so I can check your sample platform.';

    return {
      reply: noTrainReply,
      intent: 'platform_query',
      updatedDraft: currentDraft,
      awaitingSlot: context.awaitingSlot,
      source: 'local-engine',
      aiAvailable,
    };
  }

  // 4. Contextual "Where should I go now?" / next step
  if (
    /\b(where should i go|where do i go|what next|next step|guide me|enge poganum|eppadi pogavendum)\b/i.test(
      n,
    ) ||
    n.includes('कहाँ जाऊं') ||
    n.includes('कहाँ जाना') ||
    n.includes('अगला कदम') ||
    n.includes('எங்கே செல்ல') ||
    n.includes('எங்கே போக') ||
    n.includes('அடுத்து என்ன')
  ) {
    if (selectedTrain && activePlatform) {
      const srcName = getStationDisplayName(selectedTrain.sourceCode, lang);
      const reply =
        lang === 'hi'
          ? `${srcName} के मुख्य हॉल से होते हुए डेमो प्लेटफॉर्म ${activePlatform} की ओर जाएं। ट्रेन ${selectedTrain.departureTime} पर प्रस्थान करने के लिए निर्धारित है। ${selectedTrain.coachGuidance.hi}`
          : lang === 'ta'
            ? `${srcName} முதன்மை மண்டபத்திலிருந்து மாதிரி பிளாட்பார்ம் எண் ${activePlatform} க்குச் செல்லவும். ரயில் ${selectedTrain.departureTime} மணிக்குப் புறப்படும். ${selectedTrain.coachGuidance.ta}`
            : `Walk calmly from the main concourse at ${srcName} toward Demonstration Platform ${activePlatform}. Your train is scheduled to depart at ${selectedTrain.departureTime}. ${selectedTrain.coachGuidance.en}`;

      return {
        reply,
        intent: 'next_step_query',
        updatedDraft: currentDraft,
        awaitingSlot: context.awaitingSlot,
        source: 'local-engine',
        aiAvailable,
      };
    }
  }

  // 4b. Selected train details / alert follow-up query
  if (
    selectedTrain &&
    activePlatform &&
    (/\b(timing|time|depart|departure|arrive|arrival|alert|change|changed|update|summary|neram|eppo)\b/i.test(
      n,
    ) ||
      n.includes('समय') ||
      n.includes('बदला') ||
      n.includes('நேரம்') ||
      n.includes('மாற்றம்'))
  ) {
    const trainLabel = selectedTrain.localizedName[lang] || selectedTrain.name;
    const srcName = getStationDisplayName(selectedTrain.sourceCode, lang);
    const dstName = getStationDisplayName(selectedTrain.destinationCode, lang);
    const alertPart = context.platformAlert
      ? lang === 'hi'
        ? ` सिमुलेटेड अलर्ट के कारण प्लेटफॉर्म ${context.platformAlert.previousPlatform} से बदलकर ${activePlatform} हुआ है।`
        : lang === 'ta'
          ? ` மாதிரி அறிவிப்பின்படி பிளாட்பார்ம் எண் ${context.platformAlert.previousPlatform} இலிருந்து எண் ${activePlatform} க்கு மாற்றப்பட்டுள்ளது.`
          : ` A simulated alert changed its platform from ${context.platformAlert.previousPlatform} to ${activePlatform}.`
      : '';

    const reply =
      lang === 'hi'
        ? `आपकी चुनी हुई डेमो ट्रेन ${trainLabel} (${selectedTrain.trainNumber}) ${srcName} से ${dstName} के लिए ${selectedTrain.departureTime} पर डेमो प्लेटफॉर्म ${activePlatform} से चलेगी और ${selectedTrain.arrivalTime} पर पहुँचेगी।${alertPart}`
        : lang === 'ta'
          ? `நீங்கள் தேர்ந்தெடுத்த மாதிரி ரயில் ${trainLabel} (${selectedTrain.trainNumber}) ${srcName} முதல் ${dstName} வரை ${selectedTrain.departureTime} மணிக்கு மாதிரி பிளாட்பார்ம் எண் ${activePlatform} இல் புறப்பட்டு ${selectedTrain.arrivalTime} மணிக்குச் சேரும்.${alertPart}`
          : `Your selected demonstration train ${trainLabel} (${selectedTrain.trainNumber}) from ${srcName} to ${dstName} departs at ${selectedTrain.departureTime} from Demonstration Platform ${activePlatform} and arrives at ${selectedTrain.arrivalTime}.${alertPart}`;

    return {
      reply,
      intent: 'next_step_query',
      updatedDraft: currentDraft,
      awaitingSlot: context.awaitingSlot,
      source: 'local-engine',
      aiAvailable,
    };
  }

  // 5. Station help / wrong station / announcement / emergency
  if (
    /\b(wrong station|announcement|staff|help desk)\b/i.test(n) ||
    n.includes('गलत स्टेशन') ||
    n.includes('घोषणा') ||
    n.includes('தவறான நிலையம்') ||
    n.includes('அறிவிப்பு')
  ) {
    const reply =
      lang === 'hi'
        ? 'मैं मदद के लिए यहाँ हूँ। कृपया मुख्य हॉल में इलेक्ट्रॉनिक बोर्ड के पास रुकें या वर्दीधारी रेलवे स्टाफ से संपर्क करें। मैंने नीचे स्मार्ट सहायता अनुभाग खोल दिया है।'
        : lang === 'ta'
          ? 'நான் உதவத் தயாராக உள்ளேன். தயவுசெய்து முதன்மை மண்டபப் பலகை அருகே நின்று, தேவைப்பட்டால் சீருடை அணிந்த ரயில்வே ஊழியரை அணுகவும். கீழே ஸ்மார்ட் உதவிப் பகுதியைத் திறந்துள்ளேன்.'
          : 'I am here to help. Please pause near the main concourse display boards or reach out to uniformed railway staff. I have opened the Smart Help & Safety guidance section below.';

    return {
      reply,
      intent: 'station_help',
      updatedDraft: currentDraft,
      awaitingSlot: context.awaitingSlot,
      openHelpSection: true,
      source: 'local-engine',
      aiAvailable,
    };
  }

  // 5b. Comprehensive railway & passenger FAQ matcher (luggage, food, water, wheelchair, tickets, delays, safety, etc.)
  const topicMatch = matchPassengerFaqOrTopic(
    n,
    lang,
    selectedTrain ? selectedTrain.localizedName[lang] || selectedTrain.name : null,
    activePlatform,
  );
  if (topicMatch) {
    return {
      reply: topicMatch.reply,
      intent: 'station_help',
      updatedDraft: currentDraft,
      awaitingSlot: context.awaitingSlot,
      openHelpSection: topicMatch.openHelpSection,
      source: 'local-engine',
      aiAvailable,
    };
  }

  // 6. Journey slot extraction (stations + date)
  const foundStations = detectStationsInOrder(text);
  const foundDate = detectDatePhrase(text, lang);

  const updated = { ...currentDraft };
  let madeProgress = false;

  if (foundStations.length >= 2 && foundStations[0] === foundStations[1]) {
    const sameName = getStationDisplayName(foundStations[0], lang);
    const sameStationMsg =
      lang === 'hi'
        ? `प्रस्थान और गंतव्य स्टेशन एक ही (${sameName}) नहीं हो सकते। कृपया किसी अन्य गंतव्य स्टेशन का नाम बताएं।`
        : lang === 'ta'
          ? `புறப்படும் நிலையமும் சேரும் நிலையமும் ஒன்றாக (${sameName}) இருக்க முடியாது. வேறு சேரும் நிலையத்தைத் தெரிவிக்கவும்.`
          : `Your starting and destination stations cannot both be ${sameName}. Please choose a different destination station.`;

    updated.sourceCode = foundStations[0];
    updated.destinationCode = null;
    updated.confirmed = false;
    return {
      reply: sameStationMsg,
      intent: 'journey_collect',
      updatedDraft: updated,
      awaitingSlot: 'destination',
      source: 'local-engine',
      aiAvailable,
    };
  }

  if (foundStations.length >= 2) {
    updated.sourceCode = foundStations[0];
    updated.destinationCode = foundStations[1];
    updated.confirmed = false;
    madeProgress = true;
  } else if (foundStations.length === 1) {
    const code = foundStations[0];
    const looksLikeDestination =
      context.awaitingSlot === 'destination' ||
      (/\b(to|towards|for|going to)\b/i.test(n) && !/\bfrom\b/i.test(n)) ||
      n.includes('जाना') ||
      n.includes('तक') ||
      n.includes('செல்ல');

    const looksLikeSource =
      context.awaitingSlot === 'source' ||
      /\bfrom\b/i.test(n) ||
      n.includes('से') ||
      n.includes('இருந்து');

    if (context.awaitingSlot === 'destination' || (looksLikeDestination && !looksLikeSource)) {
      if (updated.sourceCode && code === updated.sourceCode) {
        const sameName = getStationDisplayName(code, lang);
        const sameMsg =
          lang === 'hi'
            ? `${sameName} पहले से आपका प्रस्थान स्टेशन है। कृपया किसी अलग गंतव्य स्टेशन का नाम बताएं।`
            : lang === 'ta'
              ? `${sameName} ஏற்கனவே புறப்படும் நிலையமாக உள்ளது. தயவுசெய்து வேறு சேரும் நிலையத்தைக் கூறவும்.`
              : `${sameName} is already set as your starting station. Please tell me a different destination station.`;
        return {
          reply: sameMsg,
          intent: 'journey_collect',
          updatedDraft: updated,
          awaitingSlot: 'destination',
          source: 'local-engine',
          aiAvailable,
        };
      }
      updated.destinationCode = code;
    } else if (context.awaitingSlot === 'source' || looksLikeSource || !updated.sourceCode) {
      updated.sourceCode = code;
    } else if (!updated.destinationCode && code !== updated.sourceCode) {
      updated.destinationCode = code;
    }
    updated.confirmed = false;
    madeProgress = true;
  }

  const hasTravelIntent =
    /\b(travel|train|go|journey|plan|route|jaana|yatra|payanam|poganum)\b/i.test(n) ||
    n.includes('जाना') ||
    n.includes('यात्रा') ||
    n.includes('செல்ல') ||
    n.includes('பயணம்');

  if (
    foundDate &&
    (hasTravelIntent ||
      foundStations.length > 0 ||
      context.awaitingSlot === 'date' ||
      Boolean(updated.sourceCode) ||
      Boolean(updated.destinationCode))
  ) {
    updated.travelDate = foundDate;
    updated.confirmed = false;
    madeProgress = true;
  } else if (context.awaitingSlot === 'date' && text.length > 0 && foundStations.length === 0) {
    updated.travelDate = text;
    updated.confirmed = false;
    madeProgress = true;
  }

  if (madeProgress || hasTravelIntent) {
    if (!updated.sourceCode) {
      return {
        reply: buildAskSourceMessage(lang),
        intent: 'journey_collect',
        updatedDraft: updated,
        awaitingSlot: 'source',
        source: 'local-engine',
        aiAvailable,
      };
    }

    if (!updated.destinationCode || updated.destinationCode === updated.sourceCode) {
      if (updated.destinationCode === updated.sourceCode) {
        updated.destinationCode = null;
      }
      return {
        reply: buildAskDestinationMessage(lang, getStationDisplayName(updated.sourceCode, lang)),
        intent: 'journey_collect',
        updatedDraft: updated,
        awaitingSlot: 'destination',
        source: 'local-engine',
        aiAvailable,
      };
    }

    if (!updated.travelDate) {
      return {
        reply: buildAskDateMessage(
          lang,
          getStationDisplayName(updated.sourceCode, lang),
          getStationDisplayName(updated.destinationCode, lang),
        ),
        intent: 'journey_collect',
        updatedDraft: updated,
        awaitingSlot: 'date',
        source: 'local-engine',
        aiAvailable,
      };
    }

    return {
      reply: buildConfirmReadyMessage(
        lang,
        getStationDisplayName(updated.sourceCode, lang),
        getStationDisplayName(updated.destinationCode, lang),
        updated.travelDate,
      ),
      intent: 'journey_confirm_ready',
      updatedDraft: updated,
      awaitingSlot: null,
      source: 'local-engine',
      aiAvailable,
    };
  }

  // 7. Greeting
  const isGreeting =
    /\b(hi|hello|hey|namaste|vanakkam|good morning|good afternoon|good evening)\b/i.test(n) ||
    n.includes('नमस्ते') ||
    n.includes('வணக்கம்');

  if (isGreeting) {
    const greetingReply =
      lang === 'hi'
        ? 'नमस्ते! मैं रेलसखी हूँ। बताइए आप किस स्टेशन से कहाँ और कब यात्रा करना चाहते हैं, या ट्रेन, प्लेटफॉर्म, सामान, भोजन या सहायता से जुड़ा कोई भी प्रश्न पूछें।'
        : lang === 'ta'
          ? 'வணக்கம்! நான் உங்கள் ரயில்சகி. நீங்கள் எங்கிருந்து எங்கு, எப்போது பயணிக்க விரும்புகிறீர்கள் எனக் கூறலாம், அல்லது ரயில், பிளாட்பார்ம், சாமான், உணவு, உதவி குறித்து எந்தக் கேள்வியையும் கேட்கலாம்.'
          : 'Namaste! I am RailSakhi. Tell me where and when you would like to travel, or ask me any question about platforms, coaches, luggage, water, senior assistance, or missed trains.';

    return {
      reply: greetingReply,
      intent: 'greeting',
      updatedDraft: updated,
      awaitingSlot: context.awaitingSlot,
      source: 'local-engine',
      aiAvailable,
    };
  }

  // 8. Helpful open-ended fallback (never dead-end refuse; also allows server Gemini to answer directly)
  const srcName = updated.sourceCode ? getStationDisplayName(updated.sourceCode, lang) : null;
  const dstName = updated.destinationCode
    ? getStationDisplayName(updated.destinationCode, lang)
    : null;
  const activeRouteSummary =
    srcName && dstName
      ? lang === 'hi'
        ? ` आपकी वर्तमान यात्रा ${srcName} से ${dstName} के लिए सेट है।`
        : lang === 'ta'
          ? ` உங்கள் தற்போதைய பயணம் ${srcName} முதல் ${dstName} வரை அமைக்கப்பட்டுள்ளது.`
          : ` Your active journey is ${srcName} to ${dstName}.`
      : '';

  const helpfulFallback =
    lang === 'hi'
      ? `मैं आपकी बात समझ रही हूँ।${activeRouteSummary} आप स्टेशन दिशा, प्लेटफॉर्म नंबर, कोच स्थिति, सामान, पानी, व्हीलचेयर सहायता, ट्रेन छूटने या किसी भी यात्रा प्रश्न के बारे में सीधे पूछ सकते हैं। कृपया थोड़ा और स्पष्ट बताएं कि आपको किस जानकारी की आवश्यकता है?`
      : lang === 'ta'
        ? `உங்கள் கேள்விக்கு உதவ நான் தயாராக உள்ளேன்.${activeRouteSummary} ரயில் வழித்தடம், பிளாட்பார்ம் எண், பெட்டி அமைப்பு, குடிநீர், சாமான், சக்கர நாற்காலி உதவி அல்லது ரயில் தவறினால் என்ன செய்வது என்பது குறித்து நீங்கள் எதை வேண்டுமானாலும் கேட்கலாம்.`
        : `I am here to help with whatever you need.${activeRouteSummary} You can ask me about routes between stations, platform directions, coach positions, luggage, food and water, senior assistance, tickets, or missed trains — just ask in your own words.`;

  return {
    reply: helpfulFallback,
    intent: 'general_guidance',
    updatedDraft: updated,
    awaitingSlot: context.awaitingSlot,
    source: 'local-engine',
    aiAvailable,
  };
}
