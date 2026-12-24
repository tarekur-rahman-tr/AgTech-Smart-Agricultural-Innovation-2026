import { createContext, useContext, useEffect, useState } from 'react';
import translations from './translations.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'en');

  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // t('key') gives the text in the chosen language, or English if a word is missing
  const t = (key) => translations[key]?.[lang] ?? translations[key]?.en ?? key;

  const toggle = () => setLang((l) => (l === 'en' ? 'bn' : 'en'));

  return (
    <LanguageContext.Provider value={{ lang, t, toggle }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLang = () => useContext(LanguageContext);
