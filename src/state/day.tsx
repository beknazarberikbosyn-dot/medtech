import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  computeSeries,
  DEFAULT_WEIGHTS,
  explain,
  facts,
  isWarning,
  minutesToOverload,
  stateOf,
  step,
  warningCrossings,
  type BucketState,
  type Explanation,
  type Facts,
} from '../lib/bucket';
import { loadSyntheticDay } from '../lib/data';
import { negativeWindows, positivesFrom, retrain } from '../lib/model';
import type { BucketPoint, Sample } from '../lib/types';
import { useHeartRate } from '../hooks/useHeartRate';
import { useNoiseMeter } from '../hooks/useNoiseMeter';
import { useStore } from './store';
import { fmt } from '../i18n';
import { reasonText } from '../lib/explainText';

export type Mode = 'demo' | 'live';

interface DayCtx {
  mode: Mode;
  setMode: (m: Mode) => void;
  ready: boolean;
  error: string | null;
  retry: () => void;
  series: BucketPoint[];
  cursor: number;
  setCursor: (i: number) => void;
  playing: boolean;
  setPlaying: (p: boolean) => void;
  fast: boolean;
  setFast: (f: boolean) => void;
  crossings: number[];
  current: BucketPoint | null;
  state: BucketState;
  warning: boolean;
  forecast: number | null;
  reasons: Explanation[];
  facts: Facts | null;
  mic: ReturnType<typeof useNoiseMeter>;
  heart: ReturnType<typeof useHeartRate>;
  manualHr: number;
  setManualHr: (n: number) => void;
}

const Ctx = createContext<DayCtx | null>(null);

const DEMO_START = '15:38';
const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));

export function DayProvider({ children }: { children: ReactNode }) {
  const { profile, weights, t, addWarning, modelTrained, episodes, setWeights } = useStore();
  const [mode, setMode] = useState<Mode>('demo');
  const [samples, setSamples] = useState<Sample[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fast, setFast] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const mic = useNoiseMeter();
  const heart = useHeartRate();
  const [manualHr, setManualHr] = useState(profile.hrNorm);
  const [live, setLive] = useState<BucketPoint[]>([]);

  useEffect(() => {
    let alive = true;
    setError(null);
    loadSyntheticDay()
      .then((s) => {
        if (!alive) return;
        setSamples(s);
        setCursor((c) => (c === 0 ? Math.max(0, s.findIndex((x) => x.t === toMin(DEMO_START))) : c));
      })
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const demoSeries = useMemo(
    () => (samples ? computeSeries(samples, profile, weights) : []),
    [samples, profile, weights],
  );
  // first run: fit the personal model to the (synthetic) journal once
  useEffect(() => {
    if (modelTrained || !demoSeries.length) return;
    const res = retrain(DEFAULT_WEIGHTS, positivesFrom(episodes), negativeWindows(demoSeries, profile));
    setWeights(res.weights, true);
  }, [modelTrained, demoSeries, episodes, profile, setWeights]);

  const crossings = useMemo(() => warningCrossings(demoSeries, profile, weights), [demoSeries, profile, weights]);

  // demo playback
  useEffect(() => {
    if (mode !== 'demo' || !playing || !demoSeries.length) return;
    const id = window.setInterval(
      () => {
        setCursor((c) => {
          if (c >= demoSeries.length - 1) {
            setPlaying(false);
            return c;
          }
          return c + 1;
        });
      },
      fast ? 90 : 450,
    );
    return () => window.clearInterval(id);
  }, [mode, playing, fast, demoSeries.length]);

  // live ticks every 5 s (dt = 1/12 min)
  const liveRef = useRef(live);
  liveRef.current = live;
  useEffect(() => {
    if (mode !== 'live') return;
    const tick = () => {
      const now = new Date();
      const s: Sample = {
        t: now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60,
        hr: heart.hr ?? manualHr,
        rmssd: heart.hrv ?? profile.rmssdNorm,
        noiseDb: mic.db ?? 45,
        place: 'live',
        context: [],
      };
      const prev = liveRef.current;
      const level = prev.length ? prev[prev.length - 1].level : 10;
      const r = step(level, s, profile, weights, 5 / 60);
      setLive([...prev, { t: s.t, level: r.level, contributions: r.contributions, released: r.released, sample: s }].slice(-720));
    };
    tick();
    const id = window.setInterval(tick, 5000);
    return () => window.clearInterval(id);
  }, [mode, heart.hr, heart.hrv, mic.db, manualHr, profile, weights]);

  const series = mode === 'demo' ? demoSeries : live;
  const idx = mode === 'demo' ? Math.min(cursor, series.length - 1) : series.length - 1;
  const current = idx >= 0 ? series[idx] : null;

  const derived = useMemo(() => {
    if (!current || idx < 0) {
      return { warning: false, forecast: null, reasons: [] as Explanation[], f: null as Facts | null };
    }
    // live series is sampled every 5 s: scale windows so "40 minutes" stays 40 minutes
    const scale = mode === 'live' ? 12 : 1;
    return {
      warning: isWarning(series, idx, profile, weights),
      forecast: mode === 'demo' ? minutesToOverload(series, idx, profile, weights) : null,
      reasons: explain(series, idx, 40 * scale),
      f: facts(series, idx, profile, 60 * scale),
    };
  }, [current, idx, series, profile, weights, mode]);

  // fire a warning (notification + vibration + record) on the rising edge
  const prevWarn = useRef(false);
  useEffect(() => {
    if (derived.warning && !prevWarn.current && current && (playing || mode === 'live')) {
      const lvl = Math.round(current.level);
      const top = derived.reasons
        .slice(0, 3)
        .map((r) => (derived.f ? reasonText(t, r.factor, derived.f) : ''))
        .filter(Boolean)
        .join(' + ');
      try {
        navigator.vibrate?.([120, 80, 120]);
      } catch {
        /* not supported */
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(t.today.notifyTitle, { body: fmt(t.today.notifyBody, { lvl, reasons: top }), tag: 'tynysh-warning' });
        } catch {
          /* some mobile browsers only allow notifications from a service worker */
        }
      }
      addWarning({
        id: `w-${Date.now()}`,
        at: new Date().toISOString(),
        level: lvl,
        followedByEpisode: null,
        synthetic: mode === 'demo',
      });
    }
    prevWarn.current = derived.warning;
  }, [derived.warning, derived.reasons, derived.f, current, playing, mode, t, addWarning]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  const value: DayCtx = {
    mode,
    setMode,
    ready: !!samples,
    error,
    retry,
    series,
    cursor: idx,
    setCursor,
    playing,
    setPlaying,
    fast,
    setFast,
    crossings,
    current,
    state: stateOf(current?.level ?? 0),
    warning: derived.warning,
    forecast: derived.forecast,
    reasons: derived.reasons,
    facts: derived.f,
    mic,
    heart,
    manualHr,
    setManualHr,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDay(): DayCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDay outside DayProvider');
  return c;
}
