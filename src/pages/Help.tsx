import { useSearchParams } from 'react-router-dom';
import { getDict, LANGS } from '../i18n';
import type { Lang } from '../lib/types';
import { Logo } from '../components/Logo';

/** Opened from the QR on the SOS card: instructions for security and staff. */
export default function Help() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('lang');
  const lang: Lang = raw === 'ru' || raw === 'en' ? raw : 'kk';
  const t = getDict(lang);
  return (
    <div className="help" lang={lang}>
      <header className="help__top">
        <Logo sub={t.help.by} />
        <div className="seg" role="group" aria-label={t.lang.label}>
          {LANGS.map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setParams({ lang: l })} lang={l}>
              {t.lang[l]}
            </button>
          ))}
        </div>
      </header>
      <main className="help__body">
        <h1>{t.help.title}</h1>
        <ol className="help__steps">
          {t.help.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </main>
    </div>
  );
}
