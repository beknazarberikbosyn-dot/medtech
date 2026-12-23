import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { MapPin, Phone, X } from 'lucide-react';
import { useStore } from '../state/store';
import { getDict, fmt, LANGS } from '../i18n';
import type { Lang } from '../lib/types';

type LocState = { kind: 'idle' } | { kind: 'locating' } | { kind: 'ready'; lat: number; lng: number; url: string } | { kind: 'denied' };

export default function Sos() {
  const { lang, sos: profile, t } = useStore();
  const phone = profile.parentPhone.replace(/\s/g, '');
  const nav = useNavigate();
  const [phrase, setPhrase] = useState<number | null>(null);
  const [cardLang, setCardLang] = useState<Lang>(lang);
  const cards = {
    ru: ['Мне слишком шумно','Мне нужен перерыв','Я хочу уйти','Мне сейчас комфортно'],
    kk: ['Маған тым шулы','Маған үзіліс қажет','Мен кеткім келеді','Қазір өзімді жайлы сезінемін'],
    en: ["It's too loud","I need a break","I want to leave","I feel comfortable now"]
  }[cardLang];
  const [qr, setQr] = useState<string>('');
  const [loc, setLoc] = useState<LocState>({ kind: 'idle' });
  const c = getDict(cardLang);

  useEffect(() => {
    const url = `${window.location.origin}${window.location.pathname}#/help?lang=${cardLang}`;
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#1d1f4f', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [cardLang]);

  // keep the screen awake while the card is shown, where supported
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav2 = navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav2.wakeLock
      ?.request('screen')
      .then((l) => (lock = l))
      .catch(() => undefined);
    return () => {
      void lock?.release();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const close = () => (window.history.length > 1 ? nav(-1) : nav('/app'));

  const sendLocation = () => {
    if (!navigator.geolocation) {
      setLoc({ kind: 'denied' });
      return;
    }
    setLoc({ kind: 'locating' });
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const lat = Number(p.coords.latitude.toFixed(5));
        const lng = Number(p.coords.longitude.toFixed(5));
        const url = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
        setLoc({ kind: 'ready', lat, lng, url });
        const body = fmt(t.sos.smsBody, { name: profile.name, url });
        const shareNav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
        if (shareNav.share) {
          try {
            await shareNav.share({ title: 'Tynysh SOS', text: body });
            return;
          } catch {
            /* fall back to SMS */
          }
        }
        window.location.href = `sms:${phone}?&body=${encodeURIComponent(body)}`;
      },
      () => setLoc({ kind: 'denied' }),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="sos" role="dialog" aria-modal="true" aria-labelledby="sos-h" lang={cardLang}>
      <div className="sos__band">
        <span className="sos__mark" aria-hidden="true">
          SOS
        </span>
        <div className="seg sos__langs" role="group" aria-label={t.lang.label}>
          {LANGS.map((l) => (
            <button key={l} type="button" aria-pressed={cardLang === l} onClick={() => setCardLang(l)} lang={l}>
              {t.lang[l]}
            </button>
          ))}
        </div>
        <button className="iconbtn iconbtn--light" onClick={close} aria-label={t.common.close}>
          <X strokeWidth={2} />
        </button>
      </div>

      <div className="sos__body">
        <h1 id="sos-h" className="sos__lead">
          {c.sos.lines[0]}
        </h1>
        <p className="sos__line">{c.sos.lines[1]}</p>
        <p className="sos__line">{c.sos.lines[2]}</p>

        <div className="sos__call">
          <p>{c.sos.call[profile.parentRole]}</p>
          {phone ? (
            <a className="sos__phone num" href={`tel:${phone}`}>
              {profile.parentPhone}
            </a>
          ) : (
            <p className="small">
              <Link to="/app/settings">{c.x.sosNoPhone}</Link>
            </p>
          )}
        </div>

        <details style={{width:'100%',marginBlock:16}}>
          <summary>{{ru:'Показать, как я себя чувствую',kk:'Көңіл күйімді көрсету',en:'Show how I feel'}[cardLang]}</summary>
          <div style={{display:'grid',gap:10,paddingBlock:12}}>
            {cards.map((label,i)=><button className="btn" type="button" key={i} aria-pressed={phrase===i}
              style={{minHeight:54,whiteSpace:'normal'}} onClick={()=>setPhrase(phrase===i?null:i)}>{label}</button>)}
            <output style={{fontSize:'1.6rem',fontWeight:700}}>{phrase===null?'':cards[phrase]}</output>
          </div>
        </details>
        <div className="sos__qr">
          {qr ? <img src={qr} alt="" width={168} height={168} /> : <div className="sos__qr-ph" />}
          <p>{c.sos.qr}</p>
        </div>
      </div>

      <div className="sos__actions">
        {phone && (
          <a className="btn btn--sos" href={`tel:${phone}`}>
            <Phone aria-hidden="true" />
            {t.sos.callBtn}
          </a>
        )}
        <button className="btn" onClick={sendLocation} disabled={loc.kind === 'locating'}>
          <MapPin aria-hidden="true" />
          {t.sos.sendLoc}
        </button>
        <p className="sos__status small" aria-live="polite">
          {loc.kind === 'locating' && t.sos.locating}
          {loc.kind === 'ready' && fmt(t.sos.locReady, { lat: loc.lat, lng: loc.lng })}
          {loc.kind === 'denied' && t.sos.locDenied}
          {loc.kind === 'idle' && t.sos.showTo}
        </p>
      </div>
    </div>
  );
}
