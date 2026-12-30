"""Extensible Indian-language registry, script-aware detection, scheme-jargon glossary and UI strings.

Adding a language means adding one entry to LANGUAGES plus its glossary/UI strings below —
no changes are needed in the orchestrator, RAG pipeline or API contract.
"""

from __future__ import annotations

import re

DEVANAGARI = re.compile(r"[\u0900-\u097F]")


class LanguageSpec:
    def __init__(
        self,
        code: str,
        name: str,
        native_name: str,
        speech_locale: str,
        stopwords: tuple[str, ...] = (),
        markers: tuple[str, ...] = (),
    ):
        self.code = code
        self.name = name
        self.native_name = native_name
        self.speech_locale = speech_locale
        self.stopwords = stopwords
        self.markers = markers


LANGUAGES: dict[str, LanguageSpec] = {
    "en": LanguageSpec("en", "English", "English", "en-IN"),
    "hi": LanguageSpec(
        "hi",
        "Hindi",
        "हिन्दी",
        "hi-IN",
        stopwords=("क्या", "कैसे", "और", "के", "की", "में", "है", "हैं", "मुझे", "चाहिए", "नहीं", "कितना", "कब"),
        markers=("क्या", "कैसे", "मुझे", "चाहिए", "हैं", "और", "नहीं", "योजना", "पात्र", "पात्रता", "दस्तावेज",
                 "आवेदन", "छात्रवृत्ति", "आय", "लाभ", "तिथि", "बताइए", "समझाइए", "मेरे", "के लिए"),
    ),
    "mr": LanguageSpec(
        "mr",
        "Marathi",
        "मराठी",
        "mr-IN",
        stopwords=("काय", "कसे", "आणि", "चे", "ची", "मध्ये", "आहे", "आहेत", "मला", "पाहिजे", "नाही", "किती", "केव्हा"),
        markers=("काय", "कसे", "मला", "पाहिजे", "आहेत", "आणि", "नाही", "योजना", "पात्र", "पात्रता", "कागदपत्रे",
                 "अर्ज", "शिष्यवृत्ती", "उत्पन्न", "लाभ", "तारीख", "सांगा", "समजावून", "माझ्या", "साठी"),
    ),
}

DEFAULT_LANGUAGE = "en"
DEVANAGARI_HI_MARKERS = {"क्या", "कैसे", "मुझे", "चाहिए", "हैं", "और", "नहीं", "बताइए", "समझाइए", "दस्तावेज़", "दस्तावेज"}
DEVANAGARI_MR_MARKERS = {"काय", "कसे", "मला", "पाहिजे", "आहेत", "आणि", "नाही", "सांगा", "समजावून", "कागदपत्रे", "अर्ज"}


def is_supported(code: str) -> bool:
    return code in LANGUAGES


def detect_language(text: str, preferred: str = "auto") -> str:
    """Detect en/hi/mr from script and language-specific markers; `preferred` overrides detection."""
    if preferred in LANGUAGES:
        return preferred
    if not DEVANAGARI.search(text or ""):
        return DEFAULT_LANGUAGE
    words = set(re.findall(r"[\u0900-\u097F]+", text))
    hi_score = len(words & DEVANAGARI_HI_MARKERS)
    mr_score = len(words & DEVANAGARI_MR_MARKERS)
    if hi_score == mr_score:
        # Shared Devanagari words: look for distinctive character sequences.
        if "ळ" in text or "वृत्ती" in text or "आहे" in text or "पाहिजे" in text:
            return "mr"
        return "hi"
    return "hi" if hi_score > mr_score else "mr"


def speech_locale(code: str) -> str:
    return LANGUAGES.get(code, LANGUAGES[DEFAULT_LANGUAGE]).speech_locale


# ---------- Scheme-jargon glossary: plain language + translations + retrieval aliases ----------

GLOSSARY: list[dict] = [
    {
        "id": "dbt",
        "term": "DBT (Direct Benefit Transfer)",
        "simple_en": "Money is sent straight from the government to your bank account using Aadhaar, without a middleman.",
        "labels": {"en": "DBT (Direct Benefit Transfer)", "hi": "सीधा लाभ हस्तांतरण (DBT)", "mr": "थेट लाभ हस्तांतरण (DBT)"},
        "simple": {
            "en": "Money is sent straight from the government to your bank account using Aadhaar, without a middleman.",
            "hi": "सरकार पैसे सीधे आपके बैंक खाते में Aadhaar से भेजती है, बीच में किसी एजेंट की ज़रूरत नहीं।",
            "mr": "सरकार पैसे थेट तुमच्या बँक खात्यात Aadhaar वापरून पाठवते, मध्ये कोणत्याही एजंटची गरज नाही.",
        },
        "aliases": ["dbt", "direct benefit transfer", "सीधा लाभ हस्तांतरण", "थेट लाभ हस्तांतरण", "बैंक खाते", "बँक खाते"],
    },
    {
        "id": "otr",
        "term": "One Time Registration (OTR)",
        "simple_en": "A single registration on the National Scholarship Portal that you create once and reuse for scholarships.",
        "labels": {"en": "One Time Registration (OTR)", "hi": "एक बार पंजीकरण (OTR)", "mr": "एकदा नोंदणी (OTR)"},
        "simple": {
            "en": "You register once on the National Scholarship Portal and reuse that same ID for scholarship applications.",
            "hi": "आप राष्ट्रीय छात्रवृत्ति पोर्टल पर एक बार पंजीकरण करते हैं और वही आईडी हर छात्रवृत्ति के लिए इस्तेमाल करते हैं।",
            "mr": "तुम्ही राष्ट्रीय शिष्यवृत्ती पोर्टलवर एकदा नोंदणी करता आणि तीच आयडी प्रत्येक शिष्यवृत्तीसाठी वापरता.",
        },
        "aliases": ["otr", "one time registration", "एक बार पंजीकरण", "एकदा नोंदणी", "nsp"],
    },
    {
        "id": "ekyc",
        "term": "e-KYC",
        "simple_en": "Online identity check using Aadhaar and an OTP to confirm that the applicant is genuine.",
        "labels": {"en": "e-KYC", "hi": "ई-केवायसी (e-KYC)", "mr": "ई-केवायसी (e-KYC)"},
        "simple": {
            "en": "An online identity check with Aadhaar and OTP that confirms who you are.",
            "hi": "Aadhaar और OTP से ऑनलाइन पहचान सत्यापन, जिससे पता चलता है कि आवेदक सही है।",
            "mr": "Aadhaar आणि OTP वापरून ऑनलाइन ओळख पडताळणी, ज्यामुळे अर्जदार खरा आहे हे सिद्ध होते.",
        },
        "aliases": ["e-kyc", "ekyc", "kyc", "पहचान सत्यापन", "ओळख पडताळणी"],
    },
    {
        "id": "bonafide",
        "term": "Bonafide / Institution Certificate",
        "simple_en": "A letter from your school or college confirming that you are a real student enrolled in that course.",
        "labels": {"en": "Bonafide Certificate", "hi": "बोनाफाइड / संस्था प्रमाणपत्र", "mr": "बोनाफाइड / संस्था प्रमाणपत्र"},
        "simple": {
            "en": "A letter from your school or college saying you are genuinely enrolled in the course.",
            "hi": "स्कूल या कॉलेज का पत्र जो पुष्टि करता है कि आप उस पाठ्यक्रम में सच में नामांकित हैं।",
            "mr": "शाळे किंवा महाविद्यालयाचे पत्र जे सांगते की तुम्ही त्या अभ्यासक्रमात खरोखर प्रवेश घेतला आहे.",
        },
        "aliases": ["bonafide", "institution certificate", "बोनाफाइड", "संस्था प्रमाणपत्र", "नामांकन"],
    },
    {
        "id": "nodal",
        "term": "Nodal Officer / Nodal Agency",
        "simple_en": "The government officer or department officially responsible for checking and approving applications for a scheme.",
        "labels": {"en": "Nodal Officer", "hi": "नोडल अधिकारी", "mr": "नोडल अधिकारी"},
        "simple": {
            "en": "The official government officer or department in charge of verifying and approving applications.",
            "hi": "वह आधिकारिक सरकारी अधिकारी या विभाग जो आवेदनों की जाँच और मंजूरी करता है।",
            "mr": "अर्जांची पडताळणी व मंजुरी करणारा अधिकृत सरकारी अधिकारी किंवा विभाग.",
        },
        "aliases": ["nodal officer", "nodal agency", "नोडल अधिकारी", "सत्यापन अधिकारी"],
    },
    {
        "id": "income_certificate",
        "term": "Income Certificate",
        "simple_en": "An official document stating your family's yearly income, issued by the state revenue/tehsil office.",
        "labels": {"en": "Income Certificate", "hi": "आय प्रमाणपत्र", "mr": "उत्पन्नाचा दाखला"},
        "simple": {
            "en": "An official paper from the tehsil/revenue office stating how much your family earns in a year.",
            "hi": "तेहसील/राजस्व कार्यालय का आधिकारिक पत्र जो बताता है कि परिवार की सालाना आय कितनी है।",
            "mr": "तहसील/महसूल कार्यालयाचा अधिकृत दाखला जो कुटुंबाचे वार्षिक उत्पन्न सांगतो.",
        },
        "aliases": ["income certificate", "आय प्रमाणपत्र", "उत्पन्नाचा दाखला", "आय", "उत्पन्न"],
    },
    {
        "id": "caste_certificate",
        "term": "Category / Caste Certificate",
        "simple_en": "An official document stating your social category (SC, ST, OBC, EBC, etc.).",
        "labels": {"en": "Category Certificate", "hi": "श्रेणी / जाति प्रमाणपत्र", "mr": "प्रवर्ग / जात प्रमाणपत्र"},
        "simple": {
            "en": "An official document that states your social category, such as SC, ST or OBC.",
            "hi": "आधिकारिक दस्तावेज़ जो बताता है कि आपकी श्रेणी SC, ST या OBC है।",
            "mr": "तुमचा सामाजिक प्रवर्ग (SC, ST, OBC इ.) सांगणारा अधिकृत दाखला.",
        },
        "aliases": ["caste certificate", "category certificate", "जाति प्रमाणपत्र", "जात प्रमाणपत्र", "श्रेणी", "प्रवर्ग"],
    },
    {
        "id": "post_matric",
        "term": "Post-Matric",
        "simple_en": "Studies after Class 10 — Class 11, 12, diploma, bachelor's, master's or professional courses.",
        "labels": {"en": "Post-Matric", "hi": "दसवीं के बाद (Post-Matric)", "mr": "दहावीनंतर (Post-Matric)"},
        "simple": {
            "en": "Any study after Class 10, such as Class 11–12, diploma, degree or postgraduate study.",
            "hi": "कक्षा 10 के बाद की पढ़ाई, जैसे कक्षा 11-12, डिप्लोमा, स्नातक या स्नातकोत्तर।",
            "mr": "दहावीनंतरचे शिक्षण, जसे ११-१२ वी, डिप्लोमा, पदवी किंवा पदव्युत्तर.",
        },
        "aliases": ["post-matric", "post matric", "दसवीं के बाद", "दहावीनंतर", "class xi"],
    },
    {
        "id": "maintenance_allowance",
        "term": "Maintenance Allowance",
        "simple_en": "Regular money paid to a student to help with study and living costs, apart from fee reimbursement.",
        "labels": {"en": "Maintenance Allowance", "hi": "निर्वाह भत्ता", "mr": "निर्वाह भत्ता"},
        "simple": {
            "en": "Money given regularly to help pay for books, food and living costs while studying.",
            "hi": "पढ़ाई के दौरान किताबों, भोजन और रहने के खर्च के लिए नियमित मिलने वाला पैसा।",
            "mr": "शिक्षणादरम्यान पुस्तके, अन्न व राहणीमानासाठी नियमित मिळणारे पैसे.",
        },
        "aliases": ["maintenance allowance", "निर्वाह भत्ता", "भत्ता", "विद्यार्थी भत्ता"],
    },
    {
        "id": "survey_based",
        "term": "Survey-based / Beneficiary List",
        "simple_en": "You do not apply online directly; the government first surveys households and prepares a list of eligible families.",
        "labels": {"en": "Survey-based", "hi": "सर्वेक्षण आधारित", "mr": "सर्वेक्षण-आधारित"},
        "simple": {
            "en": "There is no direct online application; the government surveys households and makes the beneficiary list.",
            "hi": "सीधा ऑनलाइन आवेदन नहीं होता; सरकार घरों का सर्वेक्षण कर पात्र परिवारों की सूची बनाती है।",
            "mr": "थेट ऑनलाइन अर्ज नाही; सरकार घरगुती सर्वेक्षण करून पात्र कुटुंबांची यादी तयार करते.",
        },
        "aliases": ["survey-based", "beneficiary list", "सर्वेक्षण", "सूची", "यादी"],
    },
    {
        "id": "aadhaar_seeding",
        "term": "Aadhaar-seeded Bank Account",
        "simple_en": "Your Aadhaar number is linked to your bank account so government payments can reach you safely.",
        "labels": {"en": "Aadhaar-seeded Bank Account", "hi": "Aadhaar-लिंक बैंक खाता", "mr": "Aadhaar-जोडलेले बँक खाते"},
        "simple": {
            "en": "Your Aadhaar is linked to your bank account so government money can be deposited directly.",
            "hi": "आपका Aadhaar बैंक खाते से जुड़ा है ताकि सरकारी राशि सीधे खाते में आ सके।",
            "mr": "सरकारी रक्कम थेट खात्यात जाण्यासाठी तुमचा Aadhaar बँक खात्याशी जोडलेला असतो.",
        },
        "aliases": ["aadhaar-seeded", "aadhaar seeding", "aadhaar link", "आधार लिंक", "आधार जोड"],
    },
    {
        "id": "income_cap",
        "term": "Income Ceiling / Income Cap",
        "simple_en": "The maximum yearly family income allowed to qualify for a scheme.",
        "labels": {"en": "Income Cap", "hi": "आय सीमा", "mr": "उत्पन्न मर्यादा"},
        "simple": {
            "en": "The highest annual family income a household can have and still qualify.",
            "hi": "पात्र होने के लिए परिवार की वार्षिक आय की अधिकतम सीमा।",
            "mr": "पात्र होण्यासाठी कुटुंबाचे वार्षिक उत्पन्न असू शकणारी कमाल मर्यादा.",
        },
        "aliases": ["income cap", "income ceiling", "आय सीमा", "उत्पन्न मर्यादा", "आय सीमा"],
    },
    {
        "id": "eligibility",
        "term": "Eligibility Criteria",
        "simple_en": "The official conditions you must meet to be considered for a scheme.",
        "labels": {"en": "Eligibility", "hi": "पात्रता", "mr": "पात्रता"},
        "simple": {
            "en": "The official rules about who can apply for a scheme.",
            "hi": "योजना के लिए आवेदन करने वाले व्यक्ति के लिए आधिकारिक शर्तें।",
            "mr": "योजनेसाठी अर्ज करण्याच्या अधिकृत अटी.",
        },
        "aliases": ["eligibility", "eligible", "पात्रता", "पात्र", "पात्र आहे"],
    },
    {
        "id": "scholarship",
        "term": "Scholarship",
        "simple_en": "Financial help for students — fee support, maintenance allowance or both — usually requiring enrollment and verification.",
        "labels": {"en": "Scholarship", "hi": "छात्रवृत्ति", "mr": "शिष्यवृत्ती"},
        "simple": {
            "en": "Money for students to cover fees and study costs, usually checked by the school or college.",
            "hi": "विद्यार्थियों को फीस और पढ़ाई के खर्च के लिए मिलने वाली आर्थिक सहायता।",
            "mr": "विद्यार्थ्यांना शुल्क व शिक्षण खर्चासाठी मिळणारी आर्थिक मदत.",
        },
        "aliases": ["scholarship", "scholarships", "छात्रवृत्ति", "शिष्यवृत्ती", "स्कॉलरशिप"],
    },
    {
        "id": "documents",
        "term": "Required Documents",
        "simple_en": "The official certificates and proofs you must upload or show when applying.",
        "labels": {"en": "Documents", "hi": "दस्तावेज़", "mr": "कागदपत्रे"},
        "simple": {
            "en": "The certificates and proofs you must submit with your application.",
            "hi": "आवेदन के साथ जमा करने वाले प्रमाणपत्र और कागज़ात।",
            "mr": "अर्जासोबत सादर करावयाची प्रमाणपत्रे व कागदपत्रे.",
        },
        "aliases": ["documents", "document", "dastavez", "दस्तावेज़", "दस्तावेज", "कागदपत्रे", "कागदपत्र"],
    },
    {
        "id": "deadline",
        "term": "Application Deadline",
        "simple_en": "The last date to submit the application on the official portal; dates can change each year.",
        "labels": {"en": "Deadline", "hi": "अंतिम तिथि", "mr": "अंतिम मुदत"},
        "simple": {
            "en": "The last date to submit your application; always re-check the official portal because dates change.",
            "hi": "आवेदन जमा करने की आखिरी तारीख; तारीखें बदल सकती हैं इसलिए आधिकारिक पोर्टल पर दोबारा देखें।",
            "mr": "अर्ज सादर करण्याची शेवटची तारीख; तारीख बदलू शकतात म्हणून अधिकृत पोर्टलवर पुन्हा तपासा.",
        },
        "aliases": ["deadline", "last date", "अंतिम तिथि", "अंतिम तारीख", "अंतिम मुदत", "मुदत"],
    },
    {
        "id": "rejection",
        "term": "Rejection / Verification Failure",
        "simple_en": "When an application is not accepted, often because a document, income limit or verification step did not match the rules.",
        "labels": {"en": "Rejection", "hi": "आवेदन अस्वीकार", "mr": "अर्ज नाकारणे"},
        "simple": {
            "en": "When an application is not accepted, commonly due to a document mismatch or a rule not being met.",
            "hi": "जब आवेदन स्वीकार नहीं होता, अक्सर दस्तावेज़ या शर्त पूरी न होने के कारण।",
            "mr": "अर्ज मंजूर न होणे, बहुतेक वेळा कागदपत्रे किंवा अटी पूर्ण न झाल्यामुळे.",
        },
        "aliases": ["rejection", "rejected", "asswikaar", "अस्वीकार", "नाकारले", "रद्द"],
    },
    {
        "id": "renewal",
        "term": "Renewal",
        "simple_en": "Applying again in the next academic year to keep receiving a continuing scholarship.",
        "labels": {"en": "Renewal", "hi": "नवीनीकरण", "mr": "नूतनीकरण"},
        "simple": {
            "en": "Re-applying next year with passing marks to keep getting the scholarship.",
            "hi": "अगले वर्ष पास होने के बाद छात्रवृत्ति जारी रखने के लिए फिर से आवेदन करना।",
            "mr": "पुढील वर्षी उत्तीर्ण होऊन शिष्यवृत्ती सुरू ठेवण्यासाठी पुन्हा अर्ज करणे.",
        },
        "aliases": ["renewal", "नवीनीकरण", "नूतनीकरण"],
    },
]

GLOSSARY_BY_ID = {item["id"]: item for item in GLOSSARY}


def explain_term(term_id: str, language: str) -> str | None:
    item = GLOSSARY_BY_ID.get(term_id)
    if not item:
        return None
    lang = language if language in LANGUAGES else DEFAULT_LANGUAGE
    return f"{item['labels'][lang]}: {item['simple'][lang]}"


def find_glossary_terms(text: str) -> list[str]:
    """Return glossary IDs whose aliases or labels appear in the text."""
    haystack = (text or "").lower()
    hits = []
    for item in GLOSSARY:
        candidates = [item["term"].lower(), *[a.lower() for a in item["aliases"]]]
        candidates += [label.lower() for label in item["labels"].values()]
        if any(alias in haystack for alias in candidates):
            hits.append(item["id"])
    return hits


def expand_query_terms(query: str) -> list[str]:
    """Canonical English expansion tokens for multilingual lexical retrieval."""
    haystack = (query or "").lower()
    expanded: list[str] = []
    for item in GLOSSARY:
        candidates = [item["term"].lower(), *[a.lower() for a in item["aliases"]]]
        candidates += [label.lower() for label in item["labels"].values()]
        if any(alias in haystack for alias in candidates):
            expanded.extend(item["aliases"])
            expanded.append(item["term"])
    return expanded


# ---------- Localised interface strings ----------

UI_STRINGS: dict[str, dict[str, str]] = {
    "en": {
        "disclaimer": "Indicative information only. Eligibility and approval are decided by the relevant government authority — always confirm on the official portal.",
        "not_in_records": "I could not find this in our verified scheme records, so I won't guess. Please check the official government portal or scheme guidelines.",
        "unverified_notice": "This directory record is marked unverified. Please confirm all details on the official portal before relying on them.",
        "potentially_eligible": "Potentially eligible",
        "not_eligible": "Not eligible based on available criteria",
        "more_information_required": "More information required",
        "satisfied": "Met",
        "not_satisfied": "Not met",
        "unknown": "Unknown",
        "sources": "Sources & verification",
        "verified_on": "Verified on",
        "indicative": "Indicative — confirm on official portal",
        "greeting": "Namaste! I'm your Scheme Saathi AI assistant. Ask about schemes, scholarships, eligibility, documents, deadlines, benefits or rejection reasons — I answer only from verified government records and explain difficult terms in simple language.",
        "no_history": "No conversations yet. Ask your first question to get started.",
        "consent_notice": "Scheme matching is turned off or your portfolio is incomplete, so most conditions could not be checked.",
        "not_official_decision": "This is an indicative check, NOT an official eligibility decision. The government authority makes the final decision.",
        "no_live_tracking": "Live application status and payment tracking are not connected yet. Check your application reference on the official portal.",
        "suggestions_title": "Suggested questions",
        "terminology": "Plain-language explanation",
        "cleared": "Conversation cleared.",
    },
    "hi": {
        "disclaimer": "यह केवल संकेतक जानकारी है। पात्रता और मंजूरी संबंधित सरकारी प्राधिकारी तय करता है — कृपया आधिकारिक पोर्टल पर हमेशा पुष्टि करें।",
        "not_in_records": "हमारे सत्यापित योजना रिकॉर्ड में यह जानकारी नहीं मिली, इसलिए मैं अनुमान नहीं लगाऊँगा। कृपया आधिकारिक सरकारी पोर्टल या योजना दिशानिर्देश देखें।",
        "unverified_notice": "यह रिकॉर्ड 'असत्यापित' चिह्नित है। उपयोग करने से पहले आधिकारिक पोर्टल पर सभी विवरण की पुष्टि करें।",
        "potentially_eligible": "संभावित रूप से पात्र",
        "not_eligible": "उपलब्ध मानदंडों के आधार पर पात्र नहीं",
        "more_information_required": "अधिक जानकारी आवश्यक",
        "satisfied": "पूरी हुई",
        "not_satisfied": "पूरी नहीं हुई",
        "unknown": "अज्ञात",
        "sources": "स्रोत और सत्यापन",
        "verified_on": "सत्यापित तिथि",
        "indicative": "संकेतक — आधिकारिक पोर्टल पर पुष्टि करें",
        "greeting": "नमस्ते! मैं आपका Scheme Saathi AI सहायक हूँ। योजनाएँ, छात्रवृत्ति, पात्रता, दस्तावेज़, अंतिम तिथि, लाभ या अस्वीकार के कारण पूछें — मैं केवल सत्यापित सरकारी रिकॉर्ड से उत्तर देता हूँ और कठिन शब्दों को सरल भाषा में समझाता हूँ।",
        "no_history": "अभी कोई बातचीत नहीं है। पहला प्रश्न पूछकर शुरू करें।",
        "consent_notice": "योजना मिलान बंद है या आपका पोर्टफ़ोलियो अधूरा है, इसलिए अधिकांश शर्तें जाँची नहीं जा सकीं।",
        "not_official_decision": "यह संकेतक जाँच है, आधिकारिक पात्रता निर्णय नहीं। अंतिम निर्णय सरकारी प्राधिकारी करता है।",
        "no_live_tracking": "लाइव आवेदन स्थिति और भुगतान ट्रैकिंग अभी कनेक्ट नहीं है। आधिकारिक पोर्टल पर अपना आवेदन संख्या देखें।",
        "suggestions_title": "सुझाए गए प्रश्न",
        "terminology": "सरल भाषा में अर्थ",
        "cleared": "बातचीत साफ़ हो गई।",
    },
    "mr": {
        "disclaimer": "ही केवल संकेतक माहिती आहे. पात्रता व मंजुरी संबंधित सरकारी प्राधिकरण ठरवते — नेहमी अधिकृत पोर्टलवर पुष्टी करा.",
        "not_in_records": "आमच्या पडताळलेल्या योजना नोंदींमध्ये ही माहिती सापडली नाही, म्हणून मी अंदाज लावणार नाही. कृपया अधिकृत सरकारी पोर्टल किंवा योजनेच्या मार्गदर्शक तत्त्वांनुसार तपासा.",
        "unverified_notice": "ही नोंद 'अपडताळलेली' म्हणून चिन्हांकित आहे. वापरण्यापूर्वी अधिकृत पोर्टलवर सर्व तपशील पुष्टी करा.",
        "potentially_eligible": "संभाव्यपणे पात्र",
        "not_eligible": "उपलब्ध निकषांनुसार पात्र नाही",
        "more_information_required": "अधिक माहिती आवश्यक",
        "satisfied": "पूर्ण",
        "not_satisfied": "पूर्ण नाही",
        "unknown": "माहीत नाही",
        "sources": "स्रोत व पडताळणी",
        "verified_on": "पडताळलेली तारीख",
        "indicative": "संकेतक — अधिकृत पोर्टलवर पुष्टी करा",
        "greeting": "नमस्कार! मी तुमचा Scheme Saathi AI सहाय्यक आहे. योजना, शिष्यवृत्ती, पात्रता, कागदपत्रे, अंतिम मुदत, लाभ किंवा नाकारण्याची कारणे विचारा — मी केवळ पडताळलेल्या सरकारी नोंदींवरून उत्तर देतो व कठीण शब्द सोप्या भाषेत समजावून सांगतो.",
        "no_history": "अद्याप कोणतीही चर्चा नाही. पहिला प्रश्न विचारून सुरुवात करा.",
        "consent_notice": "योजना जुळवणी बंद आहे किंवा तुमची प्रोफाइल अपूर्ण आहे, म्हणून बहुतेक अटी तपासता आल्या नाहीत.",
        "not_official_decision": "ही संकेतक तपासणी आहे, अधिकृत पात्रता निर्णय नाही. अंतिम निर्णय सरकारी प्राधिकरण करते.",
        "no_live_tracking": "थेट अर्ज स्थिती व पेमेंट ट्रॅकिंग अद्याप जोडलेले नाही. अधिकृत पोर्टलवर तुमचा अर्ज क्रमांक तपासा.",
        "suggestions_title": "सूचवलेले प्रश्न",
        "terminology": "सोप्या भाषेत अर्थ",
        "cleared": "चर्चा साफ केली.",
    },
}


SUGGESTED_QUESTIONS: dict[str, list[str]] = {
    "en": [
        "What documents are needed for the Post-Matric Scholarship?",
        "Explain the PM-KISAN application steps",
        "What is the income limit for PM-YASASVI Scholarship?",
        "Why might a scholarship application be rejected?",
    ],
    "hi": [
        "Post-Matric Scholarship के लिए कौन-कौन से दस्तावेज़ चाहिए?",
        "PM-KISAN का आवेदन प्रक्रिया सरल भाषा में समझाइए",
        "PM-YASASVI छात्रवृत्ति की आय सीमा क्या है?",
        "छात्रवृत्ति आवेदन क्यों अस्वीकार हो सकता है?",
    ],
    "mr": [
        "Post-Matric शिष्यवृत्तीसाठी कोणती कागदपत्रे लागतात?",
        "PM-KISAN चा अर्ज कसा करावा ते सोप्या भाषेत सांगा",
        "PM-YASASVI शिष्यवृत्तीची उत्पन्न मर्यादा काय आहे?",
        "शिष्यवृत्ती अर्ज का नाकारला जाऊ शकतो?",
    ],
}


def ui(key: str, language: str) -> str:
    lang = language if language in UI_STRINGS else DEFAULT_LANGUAGE
    return UI_STRINGS[lang].get(key, UI_STRINGS[DEFAULT_LANGUAGE].get(key, key))


def suggestions(language: str) -> list[str]:
    lang = language if language in SUGGESTED_QUESTIONS else DEFAULT_LANGUAGE
    return list(SUGGESTED_QUESTIONS[lang])


def language_listing() -> list[dict]:
    return [
        {"code": spec.code, "name": spec.name, "nativeName": spec.native_name, "speechLocale": spec.speech_locale}
        for spec in LANGUAGES.values()
    ]
