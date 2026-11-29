import { LANGS } from '../i18n';
import { useStore } from '../state/store';

export function LangSwitch({ compact }: { compact?: boolean }) {
  const { lang, setLang, t } = useStore();
  return (
    <div className={`seg lang ${compact ? 'lang--compact' : ''}`} role="group" aria-label={t.lang.label}>
      {LANGS.map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}>
          {t.lang[l]}
        </button>
      ))}
    </div>
  );
}
