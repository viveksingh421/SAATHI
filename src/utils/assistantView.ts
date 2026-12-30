/** Localised assistant UI labels and small display helpers (extensible for more Indian languages). */

export type AssistantLang = 'en' | 'hi' | 'mr' | 'auto';

export const ASSISTANT_LANGUAGES = [
  { code: 'auto', name: 'Auto', nativeName: 'Auto', speechLocale: 'en-IN' },
  { code: 'en', name: 'English', nativeName: 'English', speechLocale: 'en-IN' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', speechLocale: 'mr-IN' },
] as const;

export const ASSISTANT_LABELS: Record<string, Record<string, string>> = {
  en: {
    chat: 'Chat', eligibility: 'Eligibility', clear: 'Clear', history: 'History',
    placeholder: 'Ask about eligibility, documents, deadlines…',
    suggested: 'Suggested questions', typing: 'Assistant is checking verified records',
    speak: 'Read aloud', stopSpeak: 'Stop reading', voice: 'Voice input', listening: 'Listening…',
    sources: 'Sources & verification', trace: 'Agents & tools', showTrace: 'How this was answered',
    hideTrace: 'Hide agent details', disclaimer: 'Verified records only',
    clearTitle: 'Clear conversation?', clearDescription: 'This removes your conversation history from this device and the server.',
    clearConfirm: 'Clear conversation', cancel: 'Cancel', newQuestion: 'Ask a question to get started',
    officialPortal: 'Official portal', unverified: 'Unverified record',
    eligibilityTabHint: 'Check eligibility against your portfolio', openChecker: 'Open eligibility checker',
    spokenResponsesOn: 'Spoken replies on', spokenResponsesOff: 'Spoken replies off',
    voiceUnsupported: 'Voice input is not available on this device.',
  },
  hi: {
    chat: 'बातचीत', eligibility: 'पात्रता', clear: 'साफ़ करें', history: 'इतिहास',
    placeholder: 'पात्रता, दस्तावेज़, समय सीमा के बारे में पूछें…',
    suggested: 'सुझाए गए प्रश्न', typing: 'सहायक सत्यापित रिकॉर्ड देख रहा है',
    speak: 'पढ़कर सुनाएँ', stopSpeak: 'सुनाना बंद करें', voice: 'आवाज़ इनपुट', listening: 'सुन रहा है…',
    sources: 'स्रोत और सत्यापन', trace: 'एजेंट और टूल', showTrace: 'उत्तर कैसे तैयार हुआ',
    hideTrace: 'एजेंट विवरण छुपाएँ', disclaimer: 'केवल सत्यापित रिकॉर्ड',
    clearTitle: 'बातचीत साफ़ करें?', clearDescription: 'यह आपकी बातचीत का इतिहास डिवाइस और सर्वर से हटा देगा।',
    clearConfirm: 'साफ़ करें', cancel: 'रद्द करें', newQuestion: 'शुरू करने के लिए प्रश्न पूछें',
    officialPortal: 'आधिकारिक पोर्टल', unverified: 'असत्यापित रिकॉर्ड',
    eligibilityTabHint: 'अपने पोर्टफ़ोलियो से पात्रता जाँचें', openChecker: 'पात्रता जाँच खोलें',
    spokenResponsesOn: 'बोलकर उत्तर चालू', spokenResponsesOff: 'बोलकर उत्तर बंद',
    voiceUnsupported: 'इस डिवाइस पर आवाज़ इनपुट उपलब्ध नहीं है।',
  },
  mr: {
    chat: 'चर्चा', eligibility: 'पात्रता', clear: 'साफ करा', history: 'इतिहास',
    placeholder: 'पात्रता, कागदपत्रे, मुदतींबद्दल विचारा…',
    suggested: 'सुचवलेले प्रश्न', typing: 'सहायक पडताळलेल्या नोंदी तपासत आहे',
    speak: 'वाचून ऐकवा', stopSpeak: 'ऐकवणे थांबवा', voice: 'आवाज इनपुट', listening: 'ऐकत आहे…',
    sources: 'स्रोत आणि पडताळणी', trace: 'एजंट आणि साधने', showTrace: 'उत्तर कसे तयार झाले',
    hideTrace: 'एजंट तपशील लपवा', disclaimer: 'फक्त पडताळलेल्या नोंदी',
    clearTitle: 'चर्चा साफ करायची?', clearDescription: 'ही तुमच्या चर्चेचा इतिहास डिव्हाइस आणि सर्व्हरवरून काढून टाकेल.',
    clearConfirm: 'साफ करा', cancel: 'रद्द करा', newQuestion: 'सुरुवात करण्यासाठी प्रश्न विचारा',
    officialPortal: 'अधिकृत पोर्टल', unverified: 'न पडताळलेली नोंद',
    eligibilityTabHint: 'तुमच्या प्रोफाइलनुसार पात्रता तपासा', openChecker: 'पात्रता तपासणी उघडा',
    spokenResponsesOn: 'बोलून उत्तरे चालू', spokenResponsesOff: 'बोलून उत्तरे बंद',
    voiceUnsupported: 'या डिव्हाइसवर आवाज इनपुट उपलब्ध नाही.',
  },
};

export function assistantLabel(key: string, language: string): string {
  const lang = language === 'auto' || language === '' ? 'en' : language;
  return ASSISTANT_LABELS[lang]?.[key] ?? ASSISTANT_LABELS.en[key] ?? key;
}

export function speechLocale(language: string): string {
  return ASSISTANT_LANGUAGES.find((l) => l.code === language)?.speechLocale ?? 'en-IN';
}

export function timeLabel(iso?: string): string {
  if (!iso) return 'Now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Now';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function agentLabel(name: string): string {
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
