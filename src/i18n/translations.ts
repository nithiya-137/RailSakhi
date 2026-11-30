import type { LanguageCode } from '../shared/types.ts';

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  speechLang: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', speechLang: 'en-IN' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', speechLang: 'hi-IN' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', speechLang: 'ta-IN' },
];

export interface TranslationBundle {
  heroLineTag: string;
  tagline: string;
  supporting: string;
  navFeatures: string;
  navHowItWorks: string;
  navHelp: string;
  navAssistant: string;
  ctaStart: string;
  ctaExplore: string;
  chooseLanguageLabel: string;
  demoDisclaimerShort: string;
  demoDisclaimerFull: string;
  featuresKicker: string;
  featuresTitle: string;
  features: { title: string; body: string }[];
  howItWorksKicker: string;
  howItWorksTitle: string;
  howItWorksSteps: { step: string; detail: string }[];
  popularRoutesTitle: string;
  popularRoutesSubtitle: string;
  assistantTitle: string;
  assistantSubtitle: string;
  assistantStates: {
    idle: string;
    listening: string;
    processing: string;
    responding: string;
    error: string;
    completed: string;
  };
  micStart: string;
  micStop: string;
  textPlaceholder: string;
  sendBtn: string;
  repeatBtn: string;
  stopSpeakingBtn: string;
  clearChatBtn: string;
  voiceModeLabel: string;
  textModeLabel: string;
  speechUnsupportedBanner: string;
  quickPromptsLabel: string;
  quickPrompts: string[];
  confirmCardTitle: string;
  fromLabel: string;
  toLabel: string;
  dateLabel: string;
  confirmJourneyBtn: string;
  editJourneyBtn: string;
  cancelJourneyBtn: string;
  selectTrainTitle: string;
  selectTrainSubtitle: string;
  demoScheduleBadge: string;
  platformLabel: string;
  durationLabel: string;
  chooseTrainBtn: string;
  dashboardWelcome: string;
  journeyProgressTitle: string;
  journeySteps: string[];
  routeTimelineTitle: string;
  simulatePlatformBtn: string;
  missedTrainBtn: string;
  clearJourneyBtn: string;
  confirmClearTitle: string;
  confirmClearBody: string;
  confirmYes: string;
  confirmNo: string;
  platformAlertBadge: string;
  platformAlertPrev: string;
  platformAlertNext: string;
  platformAlertAction: string;
  acknowledgeAlertBtn: string;
  missedFlowTitle: string;
  missedFlowSubtitle: string;
  missedFlowSteps: string[];
  missedAlternativesTitle: string;
  missedOfficialNotice: string;
  helpTitle: string;
  helpSubtitle: string;
  helpScenarios: { id: string; title: string; guidance: string }[];
  emergencyTitle: string;
  emergencyBody: string;
  faqTitle: string;
  faqs: { q: string; a: string }[];
  recentJourneysTitle: string;
  noRecentJourneys: string;
  a11yLargeText: string;
  a11yHighContrast: string;
  a11ySpeechRate: string;
  aiFallbackNotice: string;
  aiEnhancedNotice: string;
  assistantWelcome: string;
  scrollCue: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: {
    heroLineTag: 'Speak Once · Walk Clear · Never Lost at Any Station',
    tagline: 'Your Journey. Your Language. Your Sakhi.',
    supporting: 'Travel with confidence. Just speak, and RailSakhi guides you.',
    navFeatures: 'Features',
    navHowItWorks: 'How It Works',
    navHelp: 'Smart Help',
    navAssistant: 'Assistant',
    ctaStart: 'Start My Journey',
    ctaExplore: 'Explore RailSakhi',
    chooseLanguageLabel: 'Preferred Language',
    demoDisclaimerShort: 'Demonstration prototype using sample railway schedules and simulated alerts.',
    demoDisclaimerFull:
      'Demonstration Notice: All train numbers, timings, routes, and platform alerts in RailSakhi use local sample demonstration data. RailSakhi is not connected to live Indian Railways, NTES, or IRCTC systems. Always verify official station displays and consult uniformed railway staff during actual travel.',
    featuresKicker: 'Built for Every Generation of Travellers',
    featuresTitle: 'Calm, step-by-step clarity from station entrance to coach seat',
    features: [
      {
        title: 'Speak in your language',
        body: 'Communicate naturally in English, Hindi, or Tamil by voice or simple text without navigating complex menus.',
      },
      {
        title: 'Get step-by-step journey guidance',
        body: 'Receive clear platform directions, coach access tips, and route milestones tailored to your trip.',
      },
      {
        title: 'Receive travel alerts',
        body: 'See and hear simulated platform-change announcements immediately with plain next-step advice.',
      },
      {
        title: 'Travel confidently and independently',
        body: 'Built with large readable typography, high contrast, adjustable speech speed, and calm emergency guidance.',
      },
    ],
    howItWorksKicker: 'Four Effortless Moments',
    howItWorksTitle: 'From your first spoken word to your seat on the platform',
    howItWorksSteps: [
      { step: 'Speak', detail: 'Tell RailSakhi where and when you want to travel.' },
      { step: 'Understand', detail: 'Sakhi confirms your stations and date with gentle follow-ups.' },
      { step: 'Guide', detail: 'Follow your platform, route map, and spoken instructions.' },
      { step: 'Travel Confidently', detail: 'Ask anytime about platforms, delays, or missed trains.' },
    ],
    popularRoutesTitle: 'Quick-Start Demonstration Corridors',
    popularRoutesSubtitle: 'Tap any sample route to launch immediately, or speak your own trip above',
    assistantTitle: 'RailSakhi Voice Companion',
    assistantSubtitle: 'Ask naturally or tap a quick phrase below',
    assistantStates: {
      idle: 'Ready when you are',
      listening: 'Listening to you...',
      processing: 'Understanding your request...',
      responding: 'Speaking response...',
      error: 'Microphone unavailable — type below',
      completed: 'Guidance updated',
    },
    micStart: 'Start Speaking',
    micStop: 'Stop Listening',
    textPlaceholder: 'Type your message, e.g. "Chennai to Bengaluru tomorrow"...',
    sendBtn: 'Send',
    repeatBtn: 'Repeat',
    stopSpeakingBtn: 'Stop Voice',
    clearChatBtn: 'Clear Chat',
    voiceModeLabel: 'Voice + Text',
    textModeLabel: 'Text Only',
    speechUnsupportedBanner:
      'Voice microphone recognition is unavailable or blocked in this browser. Full text input and spoken audio playback remain ready to use.',
    quickPromptsLabel: 'Try asking',
    quickPrompts: [
      'I want to travel from Chennai to Bengaluru tomorrow',
      'What is my platform?',
      'Where should I go now?',
      'I missed my train. What should I do?',
    ],
    confirmCardTitle: 'Confirm Your Journey Details',
    fromLabel: 'Starting Station',
    toLabel: 'Destination Station',
    dateLabel: 'Travel Date',
    confirmJourneyBtn: 'Confirm Journey',
    editJourneyBtn: 'Edit Details',
    cancelJourneyBtn: 'Cancel Setup',
    selectTrainTitle: 'Available Demonstration Trains',
    selectTrainSubtitle: 'Select a sample train below to open your personal Journey Dashboard',
    demoScheduleBadge: 'Demonstration Schedule',
    platformLabel: 'Demo Platform',
    durationLabel: 'Duration',
    chooseTrainBtn: 'Select This Train',
    dashboardWelcome: 'Welcome aboard your guided journey',
    journeyProgressTitle: 'Step-by-Step Station Guide',
    journeySteps: [
      'Enter the main station concourse',
      'Check overhead display & walk to your platform',
      'Locate your coach zone calmly',
      'Board safely before departure',
    ],
    routeTimelineTitle: 'Route & Intermediate Stops (Demo)',
    simulatePlatformBtn: 'Simulate Platform Change',
    missedTrainBtn: 'I Missed My Train',
    clearJourneyBtn: 'Clear Journey',
    confirmClearTitle: 'Clear Active Journey?',
    confirmClearBody: 'This will reset your selected train and return to journey setup.',
    confirmYes: 'Yes, Clear Journey',
    confirmNo: 'Keep Journey',
    platformAlertBadge: 'Simulated Platform Update',
    platformAlertPrev: 'Previous Platform',
    platformAlertNext: 'Updated Platform',
    platformAlertAction:
      'Recommended next step: Walk calmly toward the updated platform using the central lift or foot-over-bridge, and verify the overhead board on arrival.',
    acknowledgeAlertBtn: 'Got It',
    missedFlowTitle: 'Calm Missed-Train Assistance',
    missedFlowSubtitle: 'Do not worry. Here are practical, safe next steps:',
    missedFlowSteps: [
      'Step aside from the crowded platform edge to a safe seating area or concourse.',
      'Check official station announcement boards or visit the official Railway Enquiry counter.',
      'Speak to uniformed railway staff or the Station Master if you need ticket endorsement or guidance.',
      'Note: RailSakhi provides guidance only and cannot rebook or modify official railway reservations.',
    ],
    missedAlternativesTitle: 'Demonstration Alternative Trains on This Route',
    missedOfficialNotice:
      'Demonstration schedules only. Please confirm actual availability and ticket rules with official railway staff.',
    helpTitle: 'Smart Help & Responsible Guidance',
    helpSubtitle: 'Tap any situation for calm, easy-to-follow instructions',
    helpScenarios: [
      {
        id: 'cant-find-platform',
        title: 'I cannot find my platform',
        guidance:
          'Stop near the main station concourse under the large electronic display boards. Look for overhead platform arrows, or ask any uniformed railway staff or Help Desk counter for lift/ramp access to your platform.',
      },
      {
        id: 'missed-train',
        title: 'I missed my train',
        guidance:
          'Stay calm and move to a safe bench. Visit the official Railway Enquiry counter or Ticket Collector office immediately with your ticket to ask about permitted next trains or official rules.',
      },
      {
        id: 'wrong-station',
        title: 'I am at the wrong station',
        guidance:
          'Do not board an unfamiliar train. Ask the Station Master or official enquiry desk for the fastest local connection or transport to your intended boarding station.',
      },
      {
        id: 'announcement',
        title: 'I need help understanding an announcement',
        guidance:
          'Station announcements repeat frequently. Check the illuminated LED platform board nearby, or ask RailSakhi in your preferred language using the assistant above.',
      },
      {
        id: 'staff-help',
        title: 'I need assistance from railway staff',
        guidance:
          'Look for uniformed Station Masters, Railway Protection staff, or the Passenger Assistance / May I Help You booth near the main entrance for wheelchair, porter, or travel help.',
      },
      {
        id: 'first-time',
        title: 'I am travelling for the first time',
        guidance:
          'Arrive 45 minutes early, keep your ticket and ID accessible, confirm your platform number twice on overhead boards, and match your coach number on the small digital indicators along the platform.',
      },
    ],
    emergencyTitle: 'Emergency & Safety Guidance',
    emergencyBody:
      'If you feel unwell, unsafe, or face an urgent medical or security situation, immediately alert uniformed railway staff, the Station Master office, or fellow passengers nearby and use verified official station emergency channels. RailSakhi does not replace railway authorities.',
    faqTitle: 'Frequently Asked Questions',
    faqs: [
      {
        q: 'Are the train timings and platforms real-time Indian Railways data?',
        a: 'No. This prototype uses clearly labelled demonstration data so you can explore the complete voice-first journey experience safely without live API dependencies.',
      },
      {
        q: 'Does RailSakhi work without an internet AI key or microphone?',
        a: 'Yes. RailSakhi includes a built-in multilingual intent engine and full text input fallback, so every journey step works reliably even without microphone access or external AI keys.',
      },
      {
        q: 'Can RailSakhi book or change my railway ticket?',
        a: 'No. RailSakhi is an accessibility and journey guidance companion. Always use official railway counters or official booking portals for reservations.',
      },
    ],
    recentJourneysTitle: 'Recent Demonstration Journeys',
    noRecentJourneys: 'No recent journeys saved in this browser yet.',
    a11yLargeText: 'Large Text',
    a11yHighContrast: 'High Contrast',
    a11ySpeechRate: 'Voice Speed',
    aiFallbackNotice: 'Built-in offline NLU active (no paid API key required)',
    aiEnhancedNotice: 'Gemini-assisted phrasing active',
    assistantWelcome:
      'Namaste! I am RailSakhi, your calm journey companion. Tell me where you are travelling from and to, ask about your platform, or tap any suggestion below to begin.',
    scrollCue: 'Scroll to assistant',
  },
  hi: {
    heroLineTag: 'एक बार बोलें · स्पष्ट रास्ता पाएं · हर स्टेशन पर निश्चिंत रहें',
    tagline: 'आपकी यात्रा। आपकी भाषा। आपकी सखी।',
    supporting: 'आत्मविश्वास के साथ यात्रा करें। बस बोलें, और रेलसखी आपका मार्गदर्शन करेगी।',
    navFeatures: 'विशेषताएं',
    navHowItWorks: 'यह कैसे काम करता है',
    navHelp: 'स्मार्ट सहायता',
    navAssistant: 'सहायक',
    ctaStart: 'मेरी यात्रा शुरू करें',
    ctaExplore: 'रेलसखी देखें',
    chooseLanguageLabel: 'पसंदीदा भाषा',
    demoDisclaimerShort: 'यह प्रोटोटाइप नमूना रेलवे समय-सारणी और सिमुलेटेड अलर्ट का उपयोग करता है।',
    demoDisclaimerFull:
      'प्रदर्शन सूचना: रेलसखी में सभी ट्रेन नंबर, समय, मार्ग और प्लेटफॉर्म अलर्ट स्थानीय नमूना डेटा हैं। यह लाइव भारतीय रेलवे, NTES या IRCTC से जुड़ा नहीं है। वास्तविक यात्रा के दौरान हमेशा आधिकारिक स्टेशन बोर्ड और रेलवे कर्मचारियों से पुष्टि करें।',
    featuresKicker: 'हर उम्र के यात्रियों के लिए निर्मित',
    featuresTitle: 'स्टेशन प्रवेश से कोच सीट तक शांत और स्पष्ट मार्गदर्शन',
    features: [
      {
        title: 'अपनी भाषा में बोलें',
        body: 'जटिल मेनू के बिना हिंदी, तमिल या अंग्रेजी में बोलकर या लिखकर सहज संवाद करें।',
      },
      {
        title: 'कदम-दर-कदम मार्गदर्शन पाएं',
        body: 'अपनी यात्रा के अनुसार स्पष्ट प्लेटफॉर्म निर्देश, कोच मार्गदर्शन और मार्ग जानकारी प्राप्त करें।',
      },
      {
        title: 'यात्रा अलर्ट प्राप्त करें',
        body: 'सिमुलेटेड प्लेटफॉर्म बदलाव की सूचना तुरंत स्क्रीन और आवाज़ में सुनें।',
      },
      {
        title: 'आत्मविश्वास से यात्रा करें',
        body: 'बड़े अक्षर, हाई-कंट्रास्ट मोड, धीमी-तेज़ आवाज़ गति और शांत आपातकालीन मार्गदर्शन।',
      },
    ],
    howItWorksKicker: 'चार आसान चरण',
    howItWorksTitle: 'आपके पहले शब्द से प्लेटफॉर्म पर सीट तक का सफर',
    howItWorksSteps: [
      { step: 'बोलें', detail: 'बताएं कि आप कहाँ और कब यात्रा करना चाहते हैं।' },
      { step: 'समझें', detail: 'सखी आपके स्टेशन और तारीख की पुष्टि करती है।' },
      { step: 'मार्गदर्शन', detail: 'प्लेटफॉर्म, मार्ग मानचित्र और सरल निर्देश देखें।' },
      { step: 'आत्मविश्वास से यात्रा', detail: 'प्लेटफॉर्म या ट्रेन छूटने पर कभी भी पूछें।' },
    ],
    popularRoutesTitle: 'त्वरित डेमो रेल मार्ग',
    popularRoutesSubtitle: 'तुरंत शुरू करने के लिए कोई नमूना मार्ग चुनें, या ऊपर बोलकर बताएं',
    assistantTitle: 'रेलसखी वॉइस साथी',
    assistantSubtitle: 'स्वाभाविक रूप से बोलें या नीचे दिए विकल्प चुनें',
    assistantStates: {
      idle: 'आपकी बात सुनने के लिए तैयार',
      listening: 'आपकी आवाज़ सुन रही हूँ...',
      processing: 'आपका अनुरोध समझ रही हूँ...',
      responding: 'उत्तर बोल रही हूँ...',
      error: 'माइक्रोफ़ोन उपलब्ध नहीं — नीचे लिखें',
      completed: 'जानकारी अपडेट हुई',
    },
    micStart: 'बोलना शुरू करें',
    micStop: 'सुनना रोकें',
    textPlaceholder: 'संदेश लिखें, जैसे "कल दिल्ली से जयपुर जाना है"...',
    sendBtn: 'भेजें',
    repeatBtn: 'दोबारा सुनें',
    stopSpeakingBtn: 'आवाज़ रोकें',
    clearChatBtn: 'चैट साफ़ करें',
    voiceModeLabel: 'आवाज़ + टेक्स्ट',
    textModeLabel: 'केवल टेक्स्ट',
    speechUnsupportedBanner:
      'इस ब्राउज़र में माइक्रोफ़ोन उपलब्ध नहीं है। आप नीचे लिखकर पूरा उपयोग कर सकते हैं।',
    quickPromptsLabel: 'यह पूछकर देखें',
    quickPrompts: [
      'मुझे कल चेन्नई से बेंगलुरु जाना है',
      'मेरा प्लेटफॉर्म कौन सा है?',
      'अब मुझे कहाँ जाना चाहिए?',
      'मेरी ट्रेन छूट गई, अब क्या करूँ?',
    ],
    confirmCardTitle: 'अपनी यात्रा विवरण की पुष्टि करें',
    fromLabel: 'प्रारंभिक स्टेशन',
    toLabel: 'गंतव्य स्टेशन',
    dateLabel: 'यात्रा की तारीख',
    confirmJourneyBtn: 'यात्रा की पुष्टि करें',
    editJourneyBtn: 'विवरण बदलें',
    cancelJourneyBtn: 'रद्द करें',
    selectTrainTitle: 'उपलब्ध डेमो ट्रेनें',
    selectTrainSubtitle: 'अपना यात्रा डैशबोर्ड खोलने के लिए एक नमूना ट्रेन चुनें',
    demoScheduleBadge: 'प्रदर्शन समय-सारणी',
    platformLabel: 'डेमो प्लेटफॉर्म',
    durationLabel: 'अवधि',
    chooseTrainBtn: 'यह ट्रेन चुनें',
    dashboardWelcome: 'आपकी मार्गदर्शित यात्रा में स्वागत है',
    journeyProgressTitle: 'कदम-दर-कदम स्टेशन गाइड',
    journeySteps: [
      'मुख्य स्टेशन हॉल में प्रवेश करें',
      'ओवरहेड डिस्प्ले देखें और प्लेटफॉर्म पर जाएं',
      'शांति से अपना कोच क्षेत्र खोजें',
      'प्रस्थान से पहले सुरक्षित रूप से चढ़ें',
    ],
    routeTimelineTitle: 'मार्ग और मध्यवर्ती स्टेशन (डेमो)',
    simulatePlatformBtn: 'प्लेटफॉर्म बदलाव सिमुलेट करें',
    missedTrainBtn: 'मेरी ट्रेन छूट गई',
    clearJourneyBtn: 'यात्रा हटाएं',
    confirmClearTitle: 'सक्रिय यात्रा हटाएं?',
    confirmClearBody: 'इससे चयनित ट्रेन रीसेट हो जाएगी और आप नई यात्रा चुन सकेंगे।',
    confirmYes: 'हाँ, हटाएं',
    confirmNo: 'यात्रा रखें',
    platformAlertBadge: 'सिमुलेटेड प्लेटफॉर्म अपडेट',
    platformAlertPrev: 'पिछला प्लेटफॉर्म',
    platformAlertNext: 'नया प्लेटफॉर्म',
    platformAlertAction:
      'अगला कदम: मुख्य लिफ्ट या फुट-ओवर-ब्रिज का उपयोग करके नए प्लेटफॉर्म पर आराम से जाएं और बोर्ड पर पुष्टि करें।',
    acknowledgeAlertBtn: 'समझ गया',
    missedFlowTitle: 'ट्रेन छूटने पर शांत सहायता',
    missedFlowSubtitle: 'चिंता न करें। ये सुरक्षित और सरल कदम अपनाएं:',
    missedFlowSteps: [
      'भीड़-भाड़ वाले प्लेटफॉर्म किनारे से हटकर सुरक्षित बैठने की जगह पर जाएं।',
      'आधिकारिक रेलवे पूछताछ काउंटर या स्टेशन डिस्प्ले बोर्ड की जांच करें।',
      'टिकट या अगली अनुमति वाली ट्रेन की जानकारी के लिए वर्दीधारी रेलवे स्टाफ से मिलें।',
      'ध्यान दें: रेलसखी केवल मार्गदर्शन देती है और वास्तविक टिकट रीबुक नहीं कर सकती।',
    ],
    missedAlternativesTitle: 'इस मार्ग पर डेमो वैकल्पिक ट्रेनें',
    missedOfficialNotice:
      'केवल प्रदर्शन जानकारी। कृपया वास्तविक उपलब्धता के लिए आधिकारिक रेलवे स्टाफ से संपर्क करें।',
    helpTitle: 'स्मार्ट सहायता और जिम्मेदार मार्गदर्शन',
    helpSubtitle: 'आसान निर्देश देखने के लिए किसी स्थिति को चुनें',
    helpScenarios: [
      {
        id: 'cant-find-platform',
        title: 'मुझे अपना प्लेटफॉर्म नहीं मिल रहा',
        guidance:
          'मुख्य हॉल के बड़े इलेक्ट्रॉनिक बोर्ड के पास रुकें। ऊपर लगे प्लेटफॉर्म तीर देखें या वर्दीधारी रेलवे कर्मचारी से लिफ्ट/रैंप का रास्ता पूछें।',
      },
      {
        id: 'missed-train',
        title: 'मेरी ट्रेन छूट गई',
        guidance:
          'शांत रहें और सुरक्षित बेंच पर बैठें। अपने टिकट के साथ तुरंत आधिकारिक रेलवे पूछताछ काउंटर या टीटीई कार्यालय में संपर्क करें।',
      },
      {
        id: 'wrong-station',
        title: 'मैं गलत स्टेशन पर आ गया हूँ',
        guidance:
          'किसी अनजान ट्रेन में न चढ़ें। स्टेशन मास्टर या पूछताछ केंद्र से सही स्टेशन पहुंचने का सबसे सुरक्षित रास्ता पूछें।',
      },
      {
        id: 'announcement',
        title: 'घोषणा समझने में मदद चाहिए',
        guidance:
          'स्टेशन की घोषणाएं बार-बार होती हैं। पास के LED बोर्ड को देखें या ऊपर दिए रेलसखी सहायक से अपनी भाषा में पूछें।',
      },
      {
        id: 'staff-help',
        title: 'रेलवे कर्मचारियों से मदद चाहिए',
        guidance:
          'मुख्य प्रवेश द्वार के पास स्टेशन मास्टर कक्ष, रेलवे सुरक्षा बल या "मे आई हेल्प यू" बूथ पर वर्दीधारी स्टाफ से मिलें।',
      },
      {
        id: 'first-time',
        title: 'मैं पहली बार ट्रेन से यात्रा कर रहा हूँ',
        guidance:
          '45 मिनट पहले स्टेशन पहुंचें, टिकट और पहचान पत्र पास रखें, प्लेटफॉर्म नंबर बोर्ड पर दो बार जांचें और कोच संकेतक देखें।',
      },
    ],
    emergencyTitle: 'आपातकालीन और सुरक्षा मार्गदर्शन',
    emergencyBody:
      'यदि आपको अस्वस्थता महसूस हो या कोई सुरक्षा/चिकित्सा आपात स्थिति हो, तो तुरंत पास के वर्दीधारी रेलवे कर्मचारी या स्टेशन मास्टर कार्यालय को सूचित करें और आधिकारिक रेलवे सहायता चैनलों का उपयोग करें।',
    faqTitle: 'अक्सर पूछे जाने वाले प्रश्न',
    faqs: [
      {
        q: 'क्या ट्रेन का समय और प्लेटफॉर्म लाइव भारतीय रेलवे डेटा है?',
        a: 'नहीं। यह प्रोटोटाइप स्पष्ट रूप से लेबल किए गए नमूना डेटा का उपयोग करता है ताकि आप पूरा अनुभव बिना लाइव API के देख सकें।',
      },
      {
        q: 'क्या रेलसखी बिना पेड AI कुंजी या माइक्रोफ़ोन के काम करती है?',
        a: 'हाँ। इसमें अंतर्निहित बहुभाषी इंजन और टेक्स्ट इनपुट सुविधा है।',
      },
      {
        q: 'क्या रेलसखी टिकट बुक या रद्द कर सकती है?',
        a: 'नहीं। रेलसखी केवल यात्रा सहायता और मार्गदर्शन साथी है।',
      },
    ],
    recentJourneysTitle: 'हाल की डेमो यात्राएं',
    noRecentJourneys: 'अभी तक कोई हाल की यात्रा सहेजी नहीं गई है।',
    a11yLargeText: 'बड़ा टेक्स्ट',
    a11yHighContrast: 'हाई कंट्रास्ट',
    a11ySpeechRate: 'आवाज़ गति',
    aiFallbackNotice: 'अंतर्निहित ऑफलाइन NLU सक्रिय (बिना पेड API कुंजी)',
    aiEnhancedNotice: 'Gemini सहायता सक्रिय',
    assistantWelcome:
      'नमस्ते! मैं रेलसखी हूँ, आपकी यात्रा की शांत साथी। मुझे बताएं कि आप कहाँ से कहाँ जाना चाहते हैं, अपने प्लेटफॉर्म के बारे में पूछें, या नीचे दिए सुझाव चुनें।',
    scrollCue: 'सहायक तक स्क्रॉल करें',
  },
  ta: {
    heroLineTag: 'ஒருமுறை பேசுங்கள் · தெளிவான வழியைப் பெறுங்கள் · எந்த நிலையத்திலும் பயமில்லை',
    tagline: 'உங்கள் பயணம். உங்கள் மொழி. உங்கள் சகி.',
    supporting: 'நம்பிக்கையுடன் பயணம் செய்யுங்கள். பேசுங்கள், ரயில்சகி உங்களுக்கு வழிகாட்டும்.',
    navFeatures: 'அம்சங்கள்',
    navHowItWorks: 'செயல்முறை',
    navHelp: 'உதவி',
    navAssistant: 'உதவியாளர்',
    ctaStart: 'பயணத்தைத் தொடங்கு',
    ctaExplore: 'ரயில்சகியைப் பார்க்க',
    chooseLanguageLabel: 'விருப்ப மொழி',
    demoDisclaimerShort: 'மாதிரி ரயில் அட்டவணை மற்றும் உருவகப்படுத்தப்பட்ட அறிவிப்புகளைப் பயன்படுத்துகிறது.',
    demoDisclaimerFull:
      'மாதிரி அறிவிப்பு: ரயில்சகியில் உள்ள அனைத்து ரயில் எண்கள், நேரங்கள், வழித்தடங்கள் மற்றும் பிளாட்பார்ம் அறிவிப்புகள் மாதிரித் தரவு மட்டுமே. இது நேரடி இந்திய ரயில்வே, NTES அல்லது IRCTC உடன் இணைக்கப்படவில்லை. உண்மையான பயணத்தின் போது அதிகாரப்பூர்வ நிலையப் பலகைகளையும் ரயில்வே ஊழியர்களையும் சரிபார்க்கவும்.',
    featuresKicker: 'அனைத்து தலைமுறை பயணிகளுக்கும்',
    featuresTitle: 'நிலைய நுழைவாயிலிலிருந்து உங்கள் இருக்கை வரை தெளிவான வழிகாட்டல்',
    features: [
      {
        title: 'உங்கள் மொழியில் பேசுங்கள்',
        body: 'சிக்கலான மெனுக்கள் இல்லாமல் தமிழ், இந்தி அல்லது ஆங்கிலத்தில் பேசியோ தட்டச்சு செய்தோ தொடர்பு கொள்ளுங்கள்.',
      },
      {
        title: 'படிப்படியான வழிகாட்டுதல்',
        body: 'உங்கள் பயணத்திற்கான பிளாட்பார்ம், பெட்டி இருப்பிடம் மற்றும் வழித்தட விவரங்களைத் தெளிவாகப் பெறுங்கள்.',
      },
      {
        title: 'பயண அறிவிப்புகளைப் பெறுங்கள்',
        body: 'மாதிரி பிளாட்பார்ம் மாற்ற அறிவிப்புகளை உடனடியாகத் திரையிலும் குரலிலும் பெறுங்கள்.',
      },
      {
        title: 'நம்பிக்கையுடன் பயணம் செய்யுங்கள்',
        body: 'பெரிய எழுத்துகள், உயர் மாறுபாடு, குரல் வேகக் கட்டுப்பாடு மற்றும் பொறுப்பான உதவி வழிகாட்டி.',
      },
    ],
    howItWorksKicker: 'நான்கு எளிய படிகள்',
    howItWorksTitle: 'உங்கள் முதல் வார்த்தையிலிருந்து பிளாட்பார்ம் இருக்கை வரை',
    howItWorksSteps: [
      { step: 'பேசுங்கள்', detail: 'எங்கிருந்து எங்கு, எப்போது செல்ல வேண்டும் எனக் கூறுங்கள்.' },
      { step: 'புரிந்துகொள்ளும்', detail: 'நிலையம் மற்றும் தேதியை சகி உறுதிப்படுத்தும்.' },
      { step: 'வழிகாட்டும்', detail: 'பிளாட்பார்ம், வழித்தட வரைபடம் மற்றும் குரல் வழிகாட்டல்.' },
      { step: 'நம்பிக்கையுடன் பயணம்', detail: 'எந்தச் சந்தேகத்தையும் எப்போது வேண்டுமானாலும் கேளுங்கள்.' },
    ],
    popularRoutesTitle: 'விரைவு மாதிரி வழித்தடங்கள்',
    popularRoutesSubtitle: 'உடனே தொடங்க ஒரு மாதிரி வழித்தடத்தைத் தட்டவும் அல்லது மேலே பேசவும்',
    assistantTitle: 'ரயில்சகி குரல் தோழி',
    assistantSubtitle: 'இயல்பாகப் பேசுங்கள் அல்லது கீழே உள்ள கேள்வியைத் தட்டவும்',
    assistantStates: {
      idle: 'உங்கள் குரலுக்காகத் தயாராக உள்ளது',
      listening: 'உங்கள் பேச்சைக் கேட்கிறேன்...',
      processing: 'உங்கள் கோரிக்கையைப் புரிந்துகொள்கிறேன்...',
      responding: 'பதில் சொல்கிறேன்...',
      error: 'மைக்ரோஃபோன் இல்லை — கீழே தட்டச்சு செய்யவும்',
      completed: 'வழிகாட்டல் புதுப்பிக்கப்பட்டது',
    },
    micStart: 'பேசத் தொடங்கு',
    micStop: 'நிறுத்து',
    textPlaceholder: 'தட்டச்சு செய்யவும், எ.கா. "நாளை சென்னை முதல் பெங்களூரு"...',
    sendBtn: 'அனுப்பு',
    repeatBtn: 'மீண்டும் கேள்',
    stopSpeakingBtn: 'குரலை நிறுத்து',
    clearChatBtn: 'உரையாடலை அழி',
    voiceModeLabel: 'குரல் + உரை',
    textModeLabel: 'உரை மட்டும்',
    speechUnsupportedBanner:
      'இந்த உலாவியில் குரல் மைக்ரோஃபோன் ஆதரிக்கப்படவில்லை. கீழே தட்டச்சு செய்து முழுமையாகப் பயன்படுத்தலாம்.',
    quickPromptsLabel: 'இதைக் கேட்டுப் பாருங்கள்',
    quickPrompts: [
      'நாளை சென்னையில் இருந்து பெங்களூரு செல்ல வேண்டும்',
      'என் பிளாட்பார்ம் எண் என்ன?',
      'நான் இப்போது எங்கே செல்ல வேண்டும்?',
      'என் ரயில் தவறிவிட்டது. நான் என்ன செய்வது?',
    ],
    confirmCardTitle: 'உங்கள் பயண விவரங்களை உறுதிப்படுத்தவும்',
    fromLabel: 'புறப்படும் நிலையம்',
    toLabel: 'சேரும் நிலையம்',
    dateLabel: 'பயணத் தேதி',
    confirmJourneyBtn: 'பயணத்தை உறுதி செய்',
    editJourneyBtn: 'விவரங்களை மாற்று',
    cancelJourneyBtn: 'ரத்து செய்',
    selectTrainTitle: 'மாதிரி ரயில்கள்',
    selectTrainSubtitle: 'உங்கள் பயணப் பலகையைத் திறக்க ஒரு மாதிரி ரயிலைத் தேர்ந்தெடுக்கவும்',
    demoScheduleBadge: 'மாதிரி அட்டவணை',
    platformLabel: 'மாதிரி பிளாட்பார்ம்',
    durationLabel: 'பயண நேரம்',
    chooseTrainBtn: 'இந்த ரயிலைத் தேர்ந்தெடு',
    dashboardWelcome: 'உங்கள் வழிகாட்டப்பட்ட பயணத்திற்கு நல்வரவு',
    journeyProgressTitle: 'படிப்படியான நிலைய வழிகாட்டி',
    journeySteps: [
      'முதன்மை நிலைய மண்டபத்திற்குள் நுழையவும்',
      'மேல்நிலை அறிவிப்புப் பலகையைப் பார்த்து பிளாட்பார்ம் செல்லவும்',
      'உங்கள் ரயில் பெட்டி பகுதியை அமைதியாகக் கண்டறியவும்',
      'புறப்படுவதற்கு முன் பாதுகாப்பாக ஏறவும்',
    ],
    routeTimelineTitle: 'வழித்தடம் மற்றும் நிறுத்தங்கள் (மாதிரி)',
    simulatePlatformBtn: 'பிளாட்பார்ம் மாற்றத்தைக் காட்டு',
    missedTrainBtn: 'ரயில் தவறிவிட்டது',
    clearJourneyBtn: 'பயணத்தை அழி',
    confirmClearTitle: 'தற்போதைய பயணத்தை அழிக்கவா?',
    confirmClearBody: 'தேர்ந்தெடுக்கப்பட்ட ரயில் மீட்டமைக்கப்படும்.',
    confirmYes: 'ஆம், அழி',
    confirmNo: 'பயணத்தைத் தொடர்',
    platformAlertBadge: 'மாதிரி பிளாட்பார்ம் மாற்றம்',
    platformAlertPrev: 'முந்தைய பிளாட்பார்ம்',
    platformAlertNext: 'புதிய பிளாட்பார்ம்',
    platformAlertAction:
      'அடுத்த படி: மைய லிஃப்ட் அல்லது நடைமேம்பாலம் வழியாகப் புதிய பிளாட்பார்முக்கு அமைதியாகச் சென்று பலகையைச் சரிபார்க்கவும்.',
    acknowledgeAlertBtn: 'புரிந்தது',
    missedFlowTitle: 'ரயில் தவறியதற்கான அமைதியான வழிகாட்டல்',
    missedFlowSubtitle: 'கவலைப்பட வேண்டாம். பாதுகாப்பான அடுத்த படிகள்:',
    missedFlowSteps: [
      'கூட்டமான பிளாட்பார்ம் ஓரத்திலிருந்து விலகி பாதுகாப்பான இருக்கைப் பகுதிக்குச் செல்லவும்.',
      'அதிகாரப்பூர்வ ரயில்வே விசாரணை மையம் அல்லது அறிவிப்புப் பலகையைச் சரிபார்க்கவும்.',
      'உங்கள் டிக்கெட்டுடன் சீருடை அணிந்த ரயில்வே ஊழியர்கள் அல்லது நிலைய அதிகாரியை அணுகவும்.',
      'குறிப்பு: ரயில்சகி வழிகாட்டல் மட்டுமே வழங்கும்; டிக்கெட்டுகளை மாற்றாது.',
    ],
    missedAlternativesTitle: 'இந்த வழித்தடத்தில் உள்ள மாதிரி மாற்று ரயில்கள்',
    missedOfficialNotice:
      'மாதிரித் தகவல் மட்டுமே. உண்மையான இருக்கை மற்றும் விதிகளுக்கு ரயில்வே ஊழியர்களை அணுகவும்.',
    helpTitle: 'ஸ்மார்ட் உதவி மற்றும் பொறுப்பான வழிகாட்டுதல்',
    helpSubtitle: 'எளிய வழிகாட்டுதலுக்கு ஒரு சூழலைத் தேர்ந்தெடுக்கவும்',
    helpScenarios: [
      {
        id: 'cant-find-platform',
        title: 'என் பிளாட்பார்ம் எங்கே எனத் தெரியவில்லை',
        guidance:
          'முதன்மை மண்டபத்தில் உள்ள பெரிய மின்னணு பலகையின் கீழ் நில்லுங்கள். மேல்நிலை அம்புக்குறிகளைப் பார்க்கவும் அல்லது சீருடை அணிந்த ரயில்வே ஊழியர்களிடம் லிஃப்ட்/சாய்வுதளம் வழி கேளுங்கள்.',
      },
      {
        id: 'missed-train',
        title: 'நான் ரயிலைத் தவறவிட்டுவிட்டேன்',
        guidance:
          'அமைதியாக பாதுகாப்பான இருக்கையில் அமர்ந்து, உடனடியாக உங்கள் டிக்கெட்டுடன் அதிகாரப்பூர்வ ரயில்வே விசாரணை மையத்தை அணுகவும்.',
      },
      {
        id: 'wrong-station',
        title: 'நான் தவறான நிலையத்தில் இருக்கிறேன்',
        guidance:
          'தெரியாத ரயிலில் ஏற வேண்டாம். நிலைய அதிகாரி அல்லது விசாரணை மையத்திடம் சரியான நிலையத்திற்குச் செல்லும் வழியைக் கேளுங்கள்.',
      },
      {
        id: 'announcement',
        title: 'அறிவிப்பைப் புரிந்துகொள்ள உதவி வேண்டும்',
        guidance:
          'அறிவிப்புகள் மீண்டும் ஒலிக்கும். அருகிலுள்ள LED பலகையைப் பார்க்கவும் அல்லது மேலே உள்ள ரயில்சகி உதவியாளரிடம் கேளுங்கள்.',
      },
      {
        id: 'staff-help',
        title: 'ரயில்வே ஊழியர்களின் உதவி தேவை',
        guidance:
          'முதன்மை நுழைவாயில் அருகிலுள்ள நிலைய அதிகாரி அலுவலகம், ரயில்வே பாதுகாப்புப் படை அல்லது உதவி மையத்தை அணுகவும்.',
      },
      {
        id: 'first-time',
        title: 'நான் முதல் முறையாகப் பயணம் செய்கிறேன்',
        guidance:
          '45 நிமிடங்களுக்கு முன்னதாக வாருங்கள். டிக்கெட் மற்றும் அடையாள அட்டையைக் கைவசம் வைத்து, பிளாட்பார்ம் எண்ணை இருமுறை சரிபார்க்கவும்.',
      },
    ],
    emergencyTitle: 'அவசர மற்றும் பாதுகாப்பு வழிகாட்டல்',
    emergencyBody:
      'உடல்நலக் குறைவு அல்லது பாதுகாப்பு அவசர நிலை ஏற்பட்டால், உடனடியாக சீருடை அணிந்த ரயில்வே ஊழியர்கள் அல்லது நிலைய அதிகாரியிடம் தெரிவித்து அதிகாரப்பூர்வ அவசர உதவி வழிகளைப் பயன்படுத்தவும்.',
    faqTitle: 'அடிக்கடி கேட்கப்படும் கேள்விகள்',
    faqs: [
      {
        q: 'இந்த ரயில் நேரங்களும் பிளாட்பார்ம்களும் நேரடி இந்திய ரயில்வே தகவலா?',
        a: 'இல்லை. இது முழு பயண அனுபவத்தையும் காட்ட உருவாக்கப்பட்ட மாதிரித் தரவு மட்டுமே.',
      },
      {
        q: 'கட்டண AI சாவி அல்லது மைக்ரோஃபோன் இல்லாமல் ரயில்சகி இயங்குமா?',
        a: 'ஆம். உள்ளமைக்கப்பட்ட பன்மொழிப் புரிதல் மற்றும் தட்டச்சு வசதியுடன் முழுமையாக இயங்கும்.',
      },
      {
        q: 'ரயில்சகி மூலம் டிக்கெட் பதிவு செய்ய முடியுமா?',
        a: 'இல்லை. இது பயண வழிகாட்டல் மற்றும் அணுகல்தன்மை உதவியாளர் மட்டுமே.',
      },
    ],
    recentJourneysTitle: 'சமீபத்திய மாதிரிப் பயணங்கள்',
    noRecentJourneys: 'இதுவரை பயணங்கள் எதுவும் சேமிக்கப்படவில்லை.',
    a11yLargeText: 'பெரிய எழுத்து',
    a11yHighContrast: 'உயர் மாறுபாடு',
    a11ySpeechRate: 'குரல் வேகம்',
    aiFallbackNotice: 'ஆஃப்லைன் மொழிப் புரிதல் செயலில் உள்ளது (கட்டண சாவி தேவையில்லை)',
    aiEnhancedNotice: 'Gemini உதவியுடன் கூடிய உரையாடல்',
    assistantWelcome:
      'வணக்கம்! நான் ரயில்சகி, உங்கள் அமைதியான பயணத் தோழி. நீங்கள் எங்கிருந்து எங்கு செல்கிறீர்கள் எனச் சொல்லுங்கள், பிளாட்பார்ம் பற்றி கேளுங்கள், அல்லது கீழே உள்ள பரிந்துரையைத் தட்டுங்கள்.',
    scrollCue: 'உதவியாளருக்குச் செல்லவும்',
  },
};
