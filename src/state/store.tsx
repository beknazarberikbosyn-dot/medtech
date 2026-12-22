import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_WEIGHTS } from '../lib/bucket';
import { cleanCalm, positivesFrom, retrain, type TrainResult } from '../lib/model';
import {
  defaults,
  demoSpace,
  emptySpace,
  fixSpace,
  KEY,
  KEY_REAL,
  KEY_V1,
  migrateV1,
  profileToday,
  prune,
  sosOf,
  today,
  type Settings,
} from '../lib/persist';
import type { CalmWindow, ChildProfile, Episode, Lang, QuietPlace, Space, SpaceId, WarningRecord, WeightVersion } from '../lib/types';
import { isSealed, makeKey, open, seal, type Sealed, type VaultKey } from '../lib/vault';
import { getDict, type Dict } from '../i18n';

interface Loaded {
  settings: Settings;
  real: Space;
  sealed: Sealed | null;
}

function load(): Loaded {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Settings>;
      const base = defaults(p.lang ?? 'kk');
      const settings: Settings = { ...base, ...p, demo: p.demo ? fixSpace(p.demo) : base.demo, sos: { ...base.sos, ...p.sos } };
      const r = JSON.parse(localStorage.getItem(KEY_REAL) ?? 'null') as unknown;
      if (isSealed(r)) return { settings, real: emptySpace(), sealed: r };
      return { settings, real: prune(fixSpace(r as Partial<Space> | null), settings.keepDays), sealed: null };
    }
    const v1 = localStorage.getItem(KEY_V1);
    if (v1) return { ...migrateV1(JSON.parse(v1) as Record<string, unknown>), sealed: null };
  } catch {
    /* storage blocked or corrupt: start with the demo child */
  }
  return { settings: defaults(), real: emptySpace(), sealed: null };
}

/** none = no PIN; locked = encrypted, waiting for the PIN; open = PIN entered in this visit */
export type Lock = 'none' | 'locked' | 'open';

const MAX_VERSIONS = 10;
const MAX_CALM = 300;

interface Store extends Space {
  lang: Lang;
  t: Dict;
  setLang: (l: Lang) => void;
  /** whose data the app shows: the synthetic child or the real one */
  space: SpaceId;
  setSpace: (s: SpaceId) => void;
  demo: Space;
  /** the profile with sleep and routine only if they were entered today */
  profileNow: ChildProfile;
  sos: Settings['sos'];
  userPlaces: QuietPlace[];
  setProfile: (p: Partial<ChildProfile>) => void;
  addEpisode: (e: Episode) => void;
  removeEpisode: (id: string) => void;
  addWarning: (w: WarningRecord) => void;
  updateWarning: (id: string, patch: Partial<WarningRecord>) => void;
  addMeasured: (minutes: number) => void;
  addCalm: (c: CalmWindow) => void;
  /** trains on the active child's own records; `extraCalm` is for the demo day */
  train: (episodes: Episode[], extraCalm?: CalmWindow[]) => TrainResult;
  restoreWeights: (v: WeightVersion | null) => void;
  addPlace: (p: QuietPlace) => void;
  resetDemo: () => void;
  deleteReal: () => void;
  keepDays: number;
  setKeepDays: (n: number) => void;
  lock: Lock;
  setPin: (pin: string) => Promise<void>;
  removePin: () => void;
  unlock: (pin: string) => Promise<boolean>;
  lockNow: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [first] = useState(load);
  const [settings, setSettings] = useState<Settings>(first.settings);
  const [real, setReal] = useState<Space>(first.real);
  const [sealed, setSealed] = useState<Sealed | null>(first.sealed);
  const [key, setKey] = useState<VaultKey | null>(null);
  const lock: Lock = key ? 'open' : sealed ? 'locked' : 'none';

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* private mode: keep working in memory */
    }
    document.documentElement.lang = settings.lang;
  }, [settings]);

  // The newest state wins even if an older encryption finishes later.
  const saveNo = useRef(0);
  useEffect(() => {
    if (lock === 'locked') return;
    const no = ++saveNo.current;
    const write = (v: unknown) => {
      try {
        localStorage.setItem(KEY_REAL, JSON.stringify(v));
        // the old box held the child's data unprotected; both new boxes are written by now
        if (localStorage.getItem(KEY)) localStorage.removeItem(KEY_V1);
      } catch {
        /* private mode */
      }
    };
    if (!key) {
      write(real);
      return;
    }
    void seal(real, key).then((s) => {
      if (no === saveNo.current) write(s);
    });
  }, [real, key, lock]);

  const space = settings.space;
  const patch = useCallback(
    (f: (s: Space) => Space) => {
      if (space === 'demo') setSettings((st) => ({ ...st, demo: f(st.demo) }));
      else if (lock !== 'locked') setReal((r) => f(r));
    },
    [space, lock],
  );
  const active = space === 'demo' ? settings.demo : real;

  // the SOS card reads its own small copy, which stays readable without the PIN
  useEffect(() => {
    if (lock === 'locked') return;
    const next = sosOf(real.profile);
    setSettings((s) => (JSON.stringify(s.sos) === JSON.stringify(next) ? s : { ...s, sos: next }));
  }, [real.profile, lock]);

  const setLang = useCallback((lang: Lang) => setSettings((s) => ({ ...s, lang })), []);
  const setSpace = useCallback((id: SpaceId) => setSettings((s) => (s.space === id ? s : { ...s, space: id })), []);
  const setProfile = useCallback(
    (p: Partial<ChildProfile>) =>
      patch((s) => ({
        ...s,
        profile: { ...s.profile, ...p },
        ...('sleepLastNight' in p || 'unusualSchedule' in p ? { dayFactsAt: new Date().toISOString() } : {}),
      })),
    [patch],
  );
  const addEpisode = useCallback(
    (e: Episode) => patch((s) => ({ ...s, episodes: [...s.episodes, e].sort((a, b) => a.start.localeCompare(b.start)) })),
    [patch],
  );
  const removeEpisode = useCallback((id: string) => patch((s) => ({ ...s, episodes: s.episodes.filter((e) => e.id !== id) })), [patch]);
  const addWarning = useCallback((w: WarningRecord) => patch((s) => ({ ...s, warnings: [...s.warnings, w] })), [patch]);
  const updateWarning = useCallback(
    (id: string, p: Partial<WarningRecord>) => patch((s) => ({ ...s, warnings: s.warnings.map((w) => (w.id === id ? { ...w, ...p } : w)) })),
    [patch],
  );
  const addMeasured = useCallback(
    (minutes: number) => patch((s) => ({ ...s, measured: { ...s.measured, [today()]: Math.round(((s.measured[today()] ?? 0) + minutes) * 10) / 10 } })),
    [patch],
  );
  const addCalm = useCallback((c: CalmWindow) => patch((s) => ({ ...s, calm: [...s.calm, c].slice(-MAX_CALM) })), [patch]);

  const train = useCallback(
    (episodes: Episode[], extraCalm: CalmWindow[] = []): TrainResult => {
      // A real child is never trained on synthetic records.
      const eps = space === 'real' ? episodes.filter((e) => !e.synthetic) : episodes;
      const calm = cleanCalm([...active.calm, ...(space === 'demo' ? extraCalm : [])], eps).sort((a, b) => a.at.localeCompare(b.at));
      const res = retrain(active.weights, positivesFrom(eps), calm.map((c) => c.features));
      if (res.status === 'updated') {
        const version: WeightVersion = { at: new Date().toISOString(), weights: res.weights, episodes: res.episodes, calm: res.calm, heldOut: res.heldOutAfter };
        patch((s) => ({ ...s, weights: res.weights, versions: [...s.versions, version].slice(-MAX_VERSIONS) }));
      }
      return res;
    },
    [active, space, patch],
  );
  const restoreWeights = useCallback(
    (v: WeightVersion | null) =>
      patch((s) =>
        v
          ? { ...s, weights: v.weights, versions: s.versions.filter((x) => x.at <= v.at) }
          : { ...s, weights: { ...DEFAULT_WEIGHTS }, versions: [] },
      ),
    [patch],
  );

  const addPlace = useCallback((p: QuietPlace) => setSettings((s) => ({ ...s, userPlaces: [...s.userPlaces, p] })), []);
  const resetDemo = useCallback(() => setSettings((s) => ({ ...s, demo: demoSpace() })), []);
  const deleteReal = useCallback(() => {
    setKey(null);
    setSealed(null);
    setReal(emptySpace());
  }, []);
  const setKeepDays = useCallback((n: number) => {
    setSettings((s) => ({ ...s, keepDays: n }));
    setReal((r) => prune(r, n));
  }, []);

  const setPin = useCallback(async (pin: string) => setKey(await makeKey(pin)), []);
  const removePin = useCallback(() => {
    setKey(null);
    setSealed(null);
  }, []);
  const unlock = useCallback(
    async (pin: string) => {
      if (!sealed) return true;
      try {
        const k = await makeKey(pin, sealed.salt);
        const data = await open<Partial<Space>>(sealed, k);
        setReal(prune(fixSpace(data), settings.keepDays));
        setKey(k);
        setSealed(null);
        return true;
      } catch {
        return false;
      }
    },
    [sealed, settings.keepDays],
  );
  const lockNow = useCallback(() => {
    if (!key) return;
    void seal(real, key).then((s) => {
      saveNo.current++;
      try {
        localStorage.setItem(KEY_REAL, JSON.stringify(s));
      } catch {
        return; // cannot save: do not drop the only copy
      }
      setSealed(s);
      setKey(null);
      setReal(emptySpace());
    });
  }, [key, real]);

  const value = useMemo<Store>(
    () => ({
      ...active,
      profileNow: profileToday(active, space),
      lang: settings.lang,
      t: getDict(settings.lang),
      setLang,
      space,
      setSpace,
      demo: settings.demo,
      sos: space === 'demo' ? sosOf(settings.demo.profile) : settings.sos,
      userPlaces: settings.userPlaces,
      keepDays: settings.keepDays,
      setProfile,
      addEpisode,
      removeEpisode,
      addWarning,
      updateWarning,
      addMeasured,
      addCalm,
      train,
      restoreWeights,
      addPlace,
      resetDemo,
      deleteReal,
      setKeepDays,
      lock,
      setPin,
      removePin,
      unlock,
      lockNow,
    }),
    [active, space, settings, lock, setLang, setSpace, setProfile, addEpisode, removeEpisode, addWarning, updateWarning, addMeasured, addCalm, train, restoreWeights, addPlace, resetDemo, deleteReal, setKeepDays, setPin, removePin, unlock, lockNow],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
