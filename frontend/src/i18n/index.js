import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const en = {
  appName: "Creator Match",
  nav: {
    home: "Home",
    contactAdmin: "Contact admin",
    campaigns: "Campaigns",
    browse: "Browse Campaigns",
    myCampaigns: "My Campaigns",
    createCampaign: "Create Campaign",
    completed: "Completed Campaigns",
    myPayments: "My Payments",
    admin: "Admin Dashboard",
    profile: "Profile",
    logout: "Logout",
  },
  contact: {
    title: "Contact admin",
    subtitle:
      "Send a message to the platform administrators. We reply by email when possible.",
    subject: "Subject",
    message: "Message",
    send: "Send message",
    success: "Message sent.",
  },
  chatbot: {
    title: "Help",
    placeholder: "Ask about campaigns, payments, invitations…",
    send: "Send",
    hint: "Quick topics:",
  },
  lang: { choose: "Language" },
};

const hi = {
  appName: "Creator Match",
  nav: {
    home: "होम",
    contactAdmin: "एडमिन से संपर्क",
    campaigns: "अभियान",
    browse: "अभियान देखें",
    myCampaigns: "मेरे अभियान",
    createCampaign: "अभियान बनाएं",
    completed: "पूर्ण अभियान",
    myPayments: "मेरे भुगतान",
    admin: "एडमिन डैशबोर्ड",
    profile: "प्रोफ़ाइल",
    logout: "लॉग आउट",
  },
  contact: {
    title: "एडमिन से संपर्क करें",
    subtitle: "प्लेटफ़ॉर्म प्रशासकों को संदेश भेजें।",
    subject: "विषय",
    message: "संदेश",
    send: "भेजें",
    success: "संदेश भेजा गया।",
  },
  chatbot: {
    title: "सहायता",
    placeholder: "अभियान, भुगतान, निमंत्रण के बारे में पूछें…",
    send: "भेजें",
    hint: "त्वरित विषय:",
  },
  lang: { choose: "भाषा" },
};

const ta = {
  appName: "Creator Match",
  nav: {
    home: "முகப்பு",
    contactAdmin: "நிர்வாகியை தொடர்பு கொள்ள",
    campaigns: "பிரச்சாரங்கள்",
    browse: "பிரச்சாரங்களை உலாவு",
    myCampaigns: "எனது பிரச்சாரங்கள்",
    createCampaign: "பிரச்சாரம் உருவாக்கு",
    completed: "முடிந்த பிரச்சாரங்கள்",
    myPayments: "எனது கொடுப்பனவுகள்",
    admin: "நிர்வாக டாஷ்போர்டு",
    profile: "சுயவிவரம்",
    logout: "வெளியேறு",
  },
  contact: {
    title: "நிர்வாகியை தொடர்பு கொள்ள",
    subtitle: "நிர்வாகிகளுக்கு செய்தி அனுப்பவும்.",
    subject: "தலைப்பு",
    message: "செய்தி",
    send: "அனுப்பு",
    success: "செய்தி அனுப்பப்பட்டது.",
  },
  chatbot: {
    title: "உதவி",
    placeholder: "பிரச்சாரம், கொடுப்பனவு பற்றி கேளுங்கள்…",
    send: "அனுப்பு",
    hint: "விரைவு தலைப்புகள்:",
  },
  lang: { choose: "மொழி" },
};

const te = {
  ...en,
  appName: "ఇన్‌ఫ్లుయెన్సర్ ప్లాట్‌ఫారమ్",
  nav: { ...en.nav, home: "హోమ్", contactAdmin: "అడ్మిన్‌ను సంప్రదించండి" },
  lang: { choose: "భాష" },
};

const kn = {
  ...en,
  appName: "ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ವೇದಿಕೆ",
  nav: { ...en.nav, home: "ಮುಖಪುಟ", contactAdmin: "ನಿರ್ವಾಹಕರನ್ನು ಸಂಪರ್ಕಿಸಿ" },
  lang: { choose: "ಭಾಷೆ" },
};

const bn = {
  ...en,
  appName: "ইনফ্লুয়েন্সার প্ল্যাটফর্ম",
  nav: { ...en.nav, home: "হোম", contactAdmin: "অ্যাডমিনের সাথে যোগাযোগ" },
  lang: { choose: "ভাষা" },
};

const mr = {
  ...en,
  appName: "इन्फ्लुएंसर प्लॅटफॉर्म",
  nav: { ...en.nav, home: "मुख्यपृष्ठ", contactAdmin: "अॅडमिनशी संपर्क" },
  lang: { choose: "भाषा" },
};

const ml = {
  ...en,
  appName: "ഇൻഫ്ലുവൻസർ പ്ലാറ്റ്ഫോം",
  nav: { ...en.nav, home: "ഹോം", contactAdmin: "അഡ്മിനുമായി ബന്ധപ്പെടുക" },
  lang: { choose: "ഭാഷ" },
};

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    ta: { translation: ta },
    te: { translation: te },
    kn: { translation: kn },
    bn: { translation: bn },
    mr: { translation: mr },
    ml: { translation: ml },
  },
  lng: localStorage.getItem("appLang") || "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", (lng) => {
  try {
    localStorage.setItem("appLang", lng);
    document.documentElement.lang = lng;
  } catch (_) {}
});

export default i18n;
