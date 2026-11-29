import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_WEIGHTS } from '../lib/bucket';
import { DEFAULT_PROFILE } from '../lib/data';
import { seedHistory } from '../lib/seed';
import type { ChildProfile, Episode, Lang, QuietPlace, Weights, WarningRecord } from '../lib/types';
import { getDict, type Dict } from '../i18n';

const KEY = 'tynysh:v1';

export interface Persisted {
  lang: Lang;
  profile: ChildProfile;
  weights: Weights;
  episodes: Episode[];
  warnings: WarningRecord[];
  userPlaces: QuietPlace[];
  /** set once the personal model has been fitted to the journal */
  modelTrained?: boolean;
}

function fresh(lang: Lang = 'kk'): Persisted {
  const { episodes, warnings } = seedHistory();
  return { lang, profile: DEFAULT_PROFILE, weights: DEFAULT_WEIGHTS, episodes, warnings, userPlaces: [] };
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Persisted>;
      const base = fresh(parsed.lang ?? 'kk');
      return {
        ...base,
        ...parsed,
        profile: { ...base.profile, ...parsed.profile },
        weights: { ...base.weights, ...parsed.weights },
      };
    }
  } catch {
    /* storage blocked or corrupt: fall back to demo data */
  }
  return fresh();
}

interface Store extends Persisted {
  t: Dict;
  setLang: (l: Lang) => void;
  setProfile: (p: Partial<ChildProfile>) => void;
  setWeights: (w: Weights, trained?: boolean) => void;
  addEpisode: (e: Episode) => void;
  removeEpisode: (id: string) => void;
  addWarning: (w: WarningRecord) => void;
  updateWarning: (id: string, patch: Partial<WarningRecord>) => void;
  addPlace: (p: QuietPlace) => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* private mode: keep working in memory */
    }
    document.documentElement.lang = state.lang;
  }, [state]);

  const setLang = useCallback((lang: Lang) => setState((s) => ({ ...s, lang })), []);
  const setProfile = useCallback(
    (p: Partial<ChildProfile>) => setState((s) => ({ ...s, profile: { ...s.profile, ...p } })),
    [],
  );
  const setWeights = useCallback(
    (weights: Weights, trained = true) => setState((s) => ({ ...s, weights, modelTrained: trained })),
    [],
  );
  const addEpisode = useCallback(
    (e: Episode) => setState((s) => ({ ...s, episodes: [...s.episodes, e].sort((a, b) => a.start.localeCompare(b.start)) })),
    [],
  );
  const removeEpisode = useCallback(
    (id: string) => setState((s) => ({ ...s, episodes: s.episodes.filter((e) => e.id !== id) })),
    [],
  );
  const addWarning = useCallback((w: WarningRecord) => setState((s) => ({ ...s, warnings: [...s.warnings, w] })), []);
  const updateWarning = useCallback(
    (id: string, patch: Partial<WarningRecord>) =>
      setState((s) => ({ ...s, warnings: s.warnings.map((w) => (w.id === id ? { ...w, ...patch } : w)) })),
    [],
  );
  const addPlace = useCallback((p: QuietPlace) => setState((s) => ({ ...s, userPlaces: [...s.userPlaces, p] })), []);
  const reset = useCallback(() => setState((s) => fresh(s.lang)), []);

  const value = useMemo<Store>(
    () => ({
      ...state,
      t: getDict(state.lang),
      setLang,
      setProfile,
      setWeights,
      addEpisode,
      removeEpisode,
      addWarning,
      updateWarning,
      addPlace,
      reset,
    }),
    [state, setLang, setProfile, setWeights, addEpisode, removeEpisode, addWarning, updateWarning, addPlace, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
