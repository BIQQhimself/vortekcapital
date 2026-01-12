import { useEffect } from 'react';

// Map of country codes to Google Translate language codes
const countryToLanguage: Record<string, string> = {
  US: 'en', GB: 'en', AU: 'en', CA: 'en', NZ: 'en', IE: 'en',
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', PE: 'es', CL: 'es', VE: 'es', EC: 'es',
  FR: 'fr', BE: 'fr', CH: 'fr', LU: 'fr', MC: 'fr',
  DE: 'de', AT: 'de', LI: 'de',
  IT: 'it', SM: 'it', VA: 'it',
  PT: 'pt', BR: 'pt', AO: 'pt', MZ: 'pt',
  RU: 'ru', BY: 'ru', KZ: 'ru',
  CN: 'zh-CN', TW: 'zh-TW', HK: 'zh-TW', SG: 'zh-CN',
  JP: 'ja',
  KR: 'ko',
  SA: 'ar', AE: 'ar', EG: 'ar', IQ: 'ar', JO: 'ar', KW: 'ar', LB: 'ar', LY: 'ar', MA: 'ar', OM: 'ar', QA: 'ar', SY: 'ar', TN: 'ar', YE: 'ar',
  TR: 'tr',
  NL: 'nl',
  PL: 'pl',
  UA: 'uk',
  TH: 'th',
  VN: 'vi',
  ID: 'id',
  MY: 'ms',
  PH: 'tl',
  IN: 'hi',
  BD: 'bn',
  PK: 'ur',
  NG: 'en', GH: 'en', KE: 'en', ZA: 'en',
  SE: 'sv', NO: 'no', DK: 'da', FI: 'fi',
  CZ: 'cs', SK: 'sk', HU: 'hu', RO: 'ro', BG: 'bg', HR: 'hr', RS: 'sr', SI: 'sl',
  GR: 'el', CY: 'el',
  IL: 'iw',
  IR: 'fa',
};

export function useAutoLanguage() {
  useEffect(() => {
    const detectAndSetLanguage = async () => {
      // Check if language was already auto-detected in this session
      const alreadyDetected = sessionStorage.getItem('language-auto-detected');
      if (alreadyDetected) return;

      try {
        // Fetch user's location based on IP
        const response = await fetch('https://ipapi.co/json/', { 
          signal: AbortSignal.timeout(5000) 
        });
        
        if (!response.ok) return;
        
        const data = await response.json();
        const countryCode = data.country_code;
        
        if (countryCode && countryToLanguage[countryCode]) {
          const targetLang = countryToLanguage[countryCode];
          
          // Only translate if not English (since app is in English by default)
          if (targetLang !== 'en') {
            // Set Google Translate cookie/URL for the detected language
            const googleTranslateUrl = `https://translate.google.com/translate?sl=en&tl=${targetLang}&u=${encodeURIComponent(window.location.href)}`;
            
            // Instead of redirecting, we'll use the Google Translate element if available
            // Or set the language preference
            const translateElement = document.querySelector('.goog-te-combo') as HTMLSelectElement;
            if (translateElement) {
              translateElement.value = targetLang;
              translateElement.dispatchEvent(new Event('change'));
            }
          }
        }
        
        // Mark as detected so we don't repeat
        sessionStorage.setItem('language-auto-detected', 'true');
        sessionStorage.setItem('detected-country', countryCode || 'unknown');
        sessionStorage.setItem('detected-language', countryToLanguage[countryCode] || 'en');
        
      } catch (error) {
        // Silently fail - geolocation is optional
        console.log('Language auto-detection skipped');
      }
    };

    // Delay detection to not block page load
    const timer = setTimeout(detectAndSetLanguage, 2000);
    return () => clearTimeout(timer);
  }, []);
}
