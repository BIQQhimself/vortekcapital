import { useEffect } from "react";

// Country -> Google Translate language code
const countryToLanguage: Record<string, string> = {
  US: "en", GB: "en", AU: "en", CA: "en", NZ: "en", IE: "en",
  ES: "es", MX: "es", AR: "es", CO: "es", PE: "es", CL: "es", VE: "es", EC: "es",
  FR: "fr", BE: "fr", CH: "fr", LU: "fr", MC: "fr",
  DE: "de", AT: "de", LI: "de",
  IT: "it", SM: "it", VA: "it",
  PT: "pt", BR: "pt", AO: "pt", MZ: "pt",
  RU: "ru", BY: "ru", KZ: "ru",
  CN: "zh-CN", TW: "zh-TW", HK: "zh-TW", SG: "zh-CN",
  JP: "ja",
  KR: "ko",
  SA: "ar", AE: "ar", EG: "ar", IQ: "ar", JO: "ar", KW: "ar", LB: "ar", LY: "ar",
  MA: "ar", OM: "ar", QA: "ar", SY: "ar", TN: "ar", YE: "ar",
  TR: "tr", NL: "nl", PL: "pl", UA: "uk", TH: "th", VN: "vi", ID: "id", MY: "ms",
  PH: "tl", IN: "hi", BD: "bn", PK: "ur",
  NG: "en", GH: "en", KE: "en", ZA: "en",
  SE: "sv", NO: "no", DK: "da", FI: "fi",
  CZ: "cs", SK: "sk", HU: "hu", RO: "ro", BG: "bg", HR: "hr", RS: "sr", SI: "sl",
  GR: "el", CY: "el", IL: "iw", IR: "fa",
};

const STORAGE_KEY = "vortek-lang-pref";

function injectTranslateWidget() {
  if (document.getElementById("google-translate-script")) return;

  const container = document.createElement("div");
  container.id = "google_translate_element";
  container.style.cssText =
    "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;";
  document.body.appendChild(container);

  (window as any).googleTranslateElementInit = () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      new (window as any).google.translate.TranslateElement(
        { pageLanguage: "en", autoDisplay: false },
        "google_translate_element"
      );
    } catch (e) {
      console.warn("Translate init failed", e);
    }
  };

  const script = document.createElement("script");
  script.id = "google-translate-script";
  script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  script.async = true;
  document.body.appendChild(script);

  // Hide Google's translation banner
  const style = document.createElement("style");
  style.textContent = `
    .goog-te-banner-frame, .skiptranslate { display: none !important; }
    body { top: 0 !important; }
    .goog-tooltip, .goog-tooltip:hover { display: none !important; }
    .goog-text-highlight { background: transparent !important; box-shadow: none !important; }
  `;
  document.head.appendChild(style);
}

function applyLanguage(lang: string) {
  // Poll for the Translate combo and apply
  let tries = 0;
  const id = window.setInterval(() => {
    tries++;
    const sel = document.querySelector(".goog-te-combo") as HTMLSelectElement | null;
    if (sel) {
      sel.value = lang;
      sel.dispatchEvent(new Event("change"));
      window.clearInterval(id);
    } else if (tries > 30) {
      window.clearInterval(id);
    }
  }, 500);
}

export function useAutoLanguage() {
  useEffect(() => {
    const init = async () => {
      injectTranslateWidget();

      // User explicit pref wins
      const userPref = localStorage.getItem(STORAGE_KEY);
      if (userPref && userPref !== "en") {
        applyLanguage(userPref);
        return;
      }

      // Detect from IP geolocation (cached for the session)
      const cached = sessionStorage.getItem("detected-language");
      if (cached) {
        if (cached !== "en") applyLanguage(cached);
        return;
      }

      try {
        const res = await fetch("https://ipapi.co/json/", { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return;
        const data = await res.json();
        const lang = countryToLanguage[data.country_code] || "en";
        sessionStorage.setItem("detected-country", data.country_code || "");
        sessionStorage.setItem("detected-language", lang);
        if (lang !== "en") applyLanguage(lang);
      } catch {
        /* silent */
      }
    };

    const t = window.setTimeout(init, 1200);
    return () => window.clearTimeout(t);
  }, []);
}
