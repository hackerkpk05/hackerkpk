import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import UR from './lang-ur';
import PS from './lang-ps';

export const LANGS = [['en', 'EN', 'English'], ['ur', 'اردو', 'اردو'], ['ps', 'پښتو', 'پښتو']];
const DICTS = { ur: UR, ps: PS };
const Ctx = createContext({ lang: 'en', setLang: () => {}, t: (s) => s });

function readLang() {
  try { const v = localStorage.getItem('hkpk_lang'); if (v === 'ur' || v === 'ps' || v === 'en') return v; } catch { /* storage blocked */ }
  return 'en';
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(readLang);
  const setLang = useCallback((l) => { setLangState(l); try { localStorage.setItem('hkpk_lang', l); } catch { /* ignore */ } }, []);
  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang; el.dir = lang === 'en' ? 'ltr' : 'rtl';
  }, [lang]);
  const t = useCallback((s) => (typeof s === 'string' && DICTS[lang] && DICTS[lang][s]) || s, [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useLang = () => useContext(Ctx);
