import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations } from '../i18n/translations';

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    // Check if user has explicitly switched language before
    const isInitialized = localStorage.getItem('foodshop_lang_initialized');
    if (!isInitialized) {
      localStorage.setItem('foodshop_lang_initialized', 'true');
      localStorage.setItem('foodshop_lang', 'km');
      return 'km';
    }
    return localStorage.getItem('foodshop_lang') || 'km';
  });

  const setLanguage = (lang) => {
    setLanguageState(lang);
    localStorage.setItem('foodshop_lang', lang);
    localStorage.setItem('foodshop_lang_initialized', 'true');
  };

  const t = (key) => {
    const currentDict = translations[language] || translations.km || translations.en;
    if (currentDict && currentDict[key] !== undefined) {
      return currentDict[key];
    }
    // Fallback to Khmer, then English
    return (translations.km && translations.km[key]) || (translations.en && translations.en[key]) || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
