import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Globe } from 'lucide-react';

export type AppLang = 'en' | 'kn';

const STORAGE_KEY = 'harvestiq_lang';

export const KN_CATEGORIES: Record<string, string> = {
  All: 'ಎಲ್ಲಾ',
  Cereals: 'ಧಾನ್ಯಗಳು',
  Pulses: 'ಬೇಳೆಕಾಳುಗಳು',
  'Commercial Crops': 'ವಾಣಿಜ್ಯ ಬೆಳೆಗಳು',
  'Cash Crops': 'ವಾಣಿಜ್ಯ ಬೆಳೆಗಳು',
  'Plantation Crops': 'ತೋಟಗಾರಿಕೆ ಬೆಳೆಗಳು',
  Fruits: 'ಹಣ್ಣುಗಳು',
  Vegetables: 'ತರಕಾರಿಗಳು',
  Spices: 'ಮಸಾಲೆ ಪದಾರ್ಥಗಳು',
  Oilseeds: 'ಎಣ್ಣೆಬೀಜಗಳು',
  Fodder: 'ಮೇವು ಬೆಳೆಗಳು',
};

export const KN_CROPS: Record<string, string> = {
  // Cereals
  Paddy: 'ಭತ್ತ (Paddy)',
  Rice: 'ಅಕ್ಕಿ (Rice)',
  Ragi: 'ರಾಗಿ',
  Jowar: 'ಜೋಳ',
  Maize: 'ಮೆಕ್ಕೆಜೋಳ',
  Wheat: 'ಗೋಧಿ',
  Bajra: 'ಸಜ್ಜೆ (ಬಜ್ರಾ)',
  // Pulses
  Toor: 'ತೊಗರಿ ಬೇಳೆ',
  Pulses: 'ಬೇಳೆಕಾಳುಗಳು',
  'Bengal Gram': 'ಕಡಲೆ (Bengal Gram)',
  'Green Gram': 'ಹೆಸರು ಕಾಳು',
  'Black Gram': 'ಉದ್ದಿನ ಕಾಳು',
  'Horse Gram': 'ಹುರುಳಿ ಕಾಳು',
  Cowpea: 'ಅಲಸಂದೆ',
  // Commercial
  Sugarcane: 'ಕಬ್ಬು',
  Cotton: 'ಹತ್ತಿ',
  Tobacco: 'ತಂಬಾಕು',
  // Plantation
  Arecanut: 'ಅಡಿಕೆ',
  Coffee: 'ಕಾಫಿ',
  Tea: 'ಚಹಾ',
  Coconut: 'ತೆಂಗು',
  Pepper: 'ಕಾಳುಮೆಣಸು',
  Cardamom: 'ಏಲಕ್ಕಿ',
  Rubber: 'ರಬ್ಬರ್',
  // Fruits
  Banana: 'ಬಾಳೆಹಣ್ಣು',
  Mango: 'ಮಾವು',
  Grapes: 'ದ್ರಾಕ್ಷಿ',
  Pomegranate: 'ದಾಳಿಂಬೆ',
  Papaya: 'ಪಪ್ಪಾಯಿ',
  Sapota: 'ಸಪೋಟ (ಚಿಕ್ಕು)',
  Guava: 'ಸೀಬೆಹಣ್ಣು (ಪೇರಲ)',
  Jackfruit: 'ಹಲಸಿನ ಹಣ್ಣು',
  Watermelon: 'ಕಲ್ಲಂಗಡಿ',
  // Vegetables
  Tomato: 'ಟೊಮೆಟೊ',
  Onion: 'ಈರುಳ್ಳಿ',
  Potato: 'ಆಲೂಗಡ್ಡೆ',
  Beans: 'ಹುರುಳಿಕಾಯಿ (ಬೀನ್ಸ್)',
  Brinjal: 'ಬದನೆಕಾಯಿ',
  Chilli: 'ಮೆಣಸಿನಕಾಯಿ',
  Cabbage: 'ಎಲೆಕೋಸು',
  Cauliflower: 'ಹೂಕೋಸು',
  Carrot: 'ಕ್ಯಾರೆಟ್',
  Cucumber: 'ಸೌತೆಕಾಯಿ',
  Okra: 'ಬೆಂಡೆಕಾಯಿ',
  // Spices
  Turmeric: 'ಅರಿಶಿನ',
  Ginger: 'ಶುಂಠಿ',
  Garlic: 'ಬೆಳ್ಳುಳ್ಳಿ',
  Coriander: 'ಕೊತ್ತಂಬರಿ ಬೀಜ',
  // Oilseeds
  Groundnut: 'ಶೇಂಗಾ (ಕಡಲೆಕಾಯಿ)',
  Sunflower: 'ಸೂರ್ಯಕಾಂತಿ',
  Soybean: 'ಸೋಯಾಬೀನ್',
  Sesame: 'ಎಳ್ಳು',
  Castor: 'ಹರಳು',
  // Fodder
  'Fodder Maize': 'ಮೇವು ಮೆಕ್ಕೆಜೋಳ',
  'Napier Grass': 'ನೇಪಿಯರ್ ಹುಲ್ಲು',
  Lucerne: 'ಲೂಸರ್ನ್ ಮೇವು',
};

export const KN_DISTRICTS: Record<string, string> = {
  Bagalkot: 'ಬಾಗಲಕೋಟೆ',
  Ballari: 'ಬಳ್ಳಾರಿ',
  Belagavi: 'ಬೆಳಗಾವಿ',
  'Bengaluru Rural': 'ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ',
  'Bengaluru Urban': 'ಬೆಂಗಳೂರು ನಗರ',
  Bengaluru: 'ಬೆಂಗಳೂರು',
  Bidar: 'ಬೀದರ್',
  Chamarajanagar: 'ಚಾಮರಾಜನಗರ',
  Chikkaballapura: 'ಚಿಕ್ಕಬಳ್ಳಾಪುರ',
  Chikkamagaluru: 'ಚಿಕ್ಕಮಗಳೂರು',
  Chitradurga: 'ಚಿತ್ರದುರ್ಗ',
  'Dakshina Kannada': 'ದಕ್ಷಿಣ ಕನ್ನಡ',
  Davanagere: 'ದಾವಣಗೆರೆ',
  Dharwad: 'ಧಾರವಾಡ',
  Gadag: 'ಗದಗ',
  Hassan: 'ಹಾಸನ',
  Haveri: 'ಹಾವೇರಿ',
  Kalaburagi: 'ಕಲಬುರಗಿ',
  Kodagu: 'ಕೊಡಗು',
  Kolar: 'ಕೋಲಾರ',
  Koppal: 'ಕೊಪ್ಪಳ',
  Mandya: 'ಮಂಡ್ಯ',
  Mysuru: 'ಮೈಸೂರು',
  Raichur: 'ರಾಯಚೂರು',
  Ramanagara: 'ರಾಮನಗರ',
  Shivamogga: 'ಶಿವಮೊಗ್ಗ',
  Tumakuru: 'ತುಮಕೂರು',
  Udupi: 'ಉಡುಪಿ',
  'Uttara Kannada': 'ಉತ್ತರ ಕನ್ನಡ',
  Vijayapura: 'ವಿಜಯಪುರ',
  Vijayanagara: 'ವಿಜಯನಗರ',
  Yadgir: 'ಯಾದಗಿರಿ',
  All: 'ಎಲ್ಲಾ',
};

export const KN_DIVISIONS: Record<string, string> = {
  Bengaluru: 'ಬೆಂಗಳೂರು',
  Mysuru: 'ಮೈಸೂರು',
  Belagavi: 'ಬೆಳಗಾವಿ',
  Kalaburagi: 'ಕಲಬುರಗಿ',
};

export const KN_GRADES: Record<string, string> = {
  'Grade A+': 'ಗ್ರೇಡ್ A+',
  'Grade A': 'ಗ್ರೇಡ್ A',
  'Grade B': 'ಗ್ರೇಡ್ B',
};

interface LanguageContextValue {
  lang: AppLang;
  setLang: (next: AppLang) => void;
  t: (en: string, kn: string) => string;
  localizeCrop: (name: string) => string;
  localizeCategory: (cat: string) => string;
  localizeDistrict: (name: string) => string;
  localizeDivision: (div: string) => string;
  localizeGrade: (grade: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'kn' || saved === 'en') return saved;
    }
    return 'en';
  });

  const setLang = (next: AppLang) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'kn' ? 'kn' : 'en';
    }
  }, [lang]);

  const t = (en: string, kn: string) => (lang === 'kn' ? kn : en);

  const localizeCrop = (name: string) => {
    if (lang !== 'kn') return name;
    return KN_CROPS[name] ?? name;
  };

  const localizeCategory = (cat: string) => {
    if (lang !== 'kn') return cat;
    return KN_CATEGORIES[cat] ?? cat;
  };

  const localizeDistrict = (name: string) => {
    if (lang !== 'kn') return name;
    return KN_DISTRICTS[name] ?? name;
  };

  const localizeDivision = (div: string) => {
    if (lang !== 'kn') return div;
    return KN_DIVISIONS[div] ?? div;
  };

  const localizeGrade = (grade: string) => {
    if (lang !== 'kn') return grade;
    return KN_GRADES[grade] ?? grade;
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t,
        localizeCrop,
        localizeCategory,
        localizeDistrict,
        localizeDivision,
        localizeGrade,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Select application language"
      className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-emerald-950/5 border border-emerald-950/10 shrink-0"
    >
      <Globe className="w-3.5 h-3.5 text-emerald-800 ml-1.5 mr-0.5 hidden sm:inline shrink-0" />
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'en'
            ? 'bg-[#14532D] text-white'
            : 'text-emerald-950/75 hover:text-emerald-950'
        }`}
      >
        {compact ? 'EN' : 'English'}
      </button>
      <button
        type="button"
        onClick={() => setLang('kn')}
        className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'kn'
            ? 'bg-[#14532D] text-white'
            : 'text-emerald-950/75 hover:text-emerald-950'
        }`}
      >
        ಕನ್ನಡ
      </button>
    </div>
  );
}
