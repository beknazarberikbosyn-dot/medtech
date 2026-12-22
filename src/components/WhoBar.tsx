import { useDay } from '../state/day';
import { useStore } from '../state/store';
import { fmt } from '../i18n';

/** Whose data is on the screen: the fictional demo child or the real one. Always visible. */
export function WhoBar() {
  const { t, space, profile } = useStore();
  const { setMode } = useDay();
  const demo = space === 'demo';
  return (
    <div className={`whobar ${demo ? 'whobar--demo' : ''}`}>
      <span>{demo ? t.x.who.demo : profile.name ? fmt(t.x.who.realNamed, { name: profile.name }) : t.x.who.real}</span>
      <button type="button" className="linkbtn" onClick={() => setMode(demo ? 'live' : 'demo')}>
        {demo ? t.x.who.toReal : t.x.who.toDemo}
      </button>
    </div>
  );
}
