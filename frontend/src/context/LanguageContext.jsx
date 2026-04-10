import { createContext, useContext, useState } from 'react';
import translations from '../i18n/translations';

const LanguageContext = createContext();

export const LANGUAGES = [
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'ta', label: 'தமிழ்', flag: '🇮🇳' },
    { code: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
    { code: 'te', label: 'తెలుగు', flag: '🇮🇳' },
];

export function LanguageProvider({ children }) {
    const [lang, setLang] = useState(
        () => localStorage.getItem('crop_lang') || 'en'
    );

    const switchLanguage = (code) => {
        setLang(code);
        localStorage.setItem('crop_lang', code);
    };

    const t = (key) => translations[lang]?.[key] || translations['en'][key] || key;

    return (
        <LanguageContext.Provider value={{ lang, switchLanguage, t, LANGUAGES }}>
            {children}
        </LanguageContext.Provider>
    );
}

export const useLanguage = () => useContext(LanguageContext);
