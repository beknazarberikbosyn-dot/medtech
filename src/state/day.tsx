import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  computeSeries,
  explain,
  facts,
  forecast,
  isWarning,
  stateOf,
  warningCrossings,
  type BucketState,
  type Explanation,
  type Facts,
  type Forecast,
} from '../lib/bucket';
import { loadSyntheticDay } from '../lib/data';
import { advance, EMPTY_LIVE, quality, TICK_MS, type LiveState, type Quality, type Reading, type Sensors } from '../lib/live';
import { featuresBefore, featureVector, type Features } from '../lib/model';
import { demoCalm, scenarioSamples, type ScenarioId } from '../lib/scenarios';
import type { BucketPoint, CalmWindow, ContextTag, Sample } from '../lib/types';
import { useHeartRate } from '../hooks/useHeartRate';
import { useNoiseMeter } from '../hooks/useNoiseMeter';
import { useStore } from './store';
import { fmt } from '../i18n';
import { reasonText } from '../lib/explainText';

/** demo = the synthetic child on a synthetic day; live = the real child on real sensors */
export type Mode = 'demo' | 'live';

interface DayCtx {
  mode: Mode;
  setMode: (m: Mode) => void;
  ready: boolean;
  error: string | null;
  retry: () => void;
  scenario: ScenarioId;
  setScenario: (s: ScenarioId) => void;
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
  forecast: Forecast;
  reasons: Explanation[];
  facts: Facts | null;
  /** live mode only */
  quality: Quality | null;
  mic: ReturnType<typeof useNoiseMeter>;
  heart: ReturnType<typeof useHeartRate>;
  manualHr: number | null;
  setManualHr: (n: number) => void;
  context: ContextTag[] | null;
  setContext: (tags: ContextTag[]) => void;
  /** what the sensors measured before this moment; undefined when they did not */
  featuresAt: (ms: number) => Features | undefined;
}

const Ctx = createContext<DayCtx | null>(null);

export function DayProvider({ children }: { children: ReactNode }) {
  const { profileNow: profile, weights, t, addWarning, addMeasured, addCalm, space, setSpace, lock, versions, episodes, train } = useStore();
  const mode: Mode = space === 'demo' ? 'demo' : 'live';
  const [daySamples, setDaySamples] = useState<Sample[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scenario, setScenarioId] = useState<ScenarioId>('day');
  const [cursor, setCursor] = useState(0);
  const [playing, setPlayingRaw] = useState(false);
  const [fast, setFast] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const mic = useNoiseMeter();
  const heart = useHeartRate();
  const [manual, setManual] = useState<Reading | null>(null);
  const [context, setContextState] = useState<{ tags: ContextTag[]; at: number } | null>(null);
  const [live, setLive] = useState<LiveState>(EMPTY_LIVE);
  const [quality_, setQuality] = useState<Quality | null>(null);

  // ── demo: synthetic day and scenarios ─────────────────────────────────
  useEffect(() => {
    let alive = true;
    setError(null);
    loadSyntheticDay()
      .then((s) => {
        if (!alive) return;
        setDaySamples(s);
        setCursor((c) => (c === 0 ? scenarioSamples('day', s).start : c));
      })
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const demoSeries = useMemo(
    () => (daySamples && mode === 'demo' ? computeSeries(scenarioSamples(scenario, daySamples).samples, profile, weights) : []),
    [daySamples, scenario, profile, weights, mode],
  );
  const setScenario = useCallback(
    (id: ScenarioId) => {
      if (!daySamples) return;
      setScenarioId(id);
      setCursor(scenarioSamples(id, daySamples).start);
      setPlayingRaw(id !== 'day');
    },
    [daySamples],
  );

  // The demo child's weights are fitted once to the demo child's synthetic journal.
  const demoTrained = useRef(false);
  useEffect(() => {
    if (mode !== 'demo' || demoTrained.current || !daySamples) return;
    demoTrained.current = true;
    if (versions.length) return;
    train(episodes, demoCalm(daySamples, profile).map((features, i): CalmWindow => ({ at: new Date(i * 86_400_000).toISOString(), features })));
  }, [mode, daySamples, versions, profile, episodes, train]);

  const crossings = useMemo(() => warningCrossings(demoSeries, profile, weights), [demoSeries, profile, weights]);

  const setPlaying = useCallback(
    (p: boolean) => {
      // play at the end starts the scenario again
      if (p && daySamples) setCursor((c) => (c >= demoSeries.length - 1 ? scenarioSamples(scenario, daySamples).start : c));
      setPlayingRaw(p);
    },
    [daySamples, demoSeries.length, scenario],
  );
  useEffect(() => {
    if (mode !== 'demo' || !playing || !demoSeries.length) return;
    const id = window.setInterval(
      () => {
        setCursor((c) => {
          if (c >= demoSeries.length - 1) {
            setPlayingRaw(false);
            return c;
          }
          return c + 1;
        });
      },
      fast ? 90 : 450,
    );
    return () => window.clearInterval(id);
  }, [mode, playing, fast, demoSeries.length]);

  // ── live: one independent clock ───────────────────────────────────────
  // Everything the clock needs sits in a ref, so a new reading, a moved slider
  // or changed weights never restart the timer or trigger an extra step.
  const input = useRef({ profile, weights, manual, context });
  input.current = { profile, weights, manual, context };
  const micLatest = mic.latest;
  const heartLatest = heart.latest;
  useEffect(() => {
    if (mode !== 'live' || lock === 'locked') return;
    const tick = () => {
      const now = Date.now();
      const { profile: p, weights: w, manual: m, context: c } = input.current;
      const sensors: Sensors = { hr: heartLatest.current.hr, hrv: heartLatest.current.hrv, noise: micLatest.current, manualHr: m, context: c };
      setQuality(quality(sensors, now, p));
      setLive((s) => advance(s, sensors, now, p, w));
    };
    tick();
    const id = window.setInterval(tick, TICK_MS);
    // browsers slow timers down in hidden tabs: catch up at once on return
    const onShow = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [mode, lock, heartLatest, micLatest]);

  // measured time (saved once a minute) and calm half hours for training
  const book = useRef({ minutes: 0, seen: 0, calmFrom: 0 });
  useEffect(() => {
    const last = live.series[live.series.length - 1];
    if (mode !== 'live' || !last || last.t <= book.current.seen) return;
    book.current.seen = last.t;
    if (!book.current.calmFrom) book.current.calmFrom = last.t;
    if (last.gap) {
      book.current.calmFrom = last.t;
      return;
    }
    book.current.minutes += last.dt;
    if (book.current.minutes >= 1) {
      addMeasured(book.current.minutes);
      book.current.minutes = 0;
    }
    if (last.t - book.current.calmFrom >= 30) {
      book.current.calmFrom = last.t;
      const features = last.level < 40 ? featuresBefore(live.series, last.t, profile) : undefined;
      if (features) addCalm({ at: new Date().toISOString(), features });
    }
  }, [live, mode, profile, addMeasured, addCalm]);

  // ── what the screens show ─────────────────────────────────────────────
  const series = mode === 'demo' ? demoSeries : live.series;
  const idx = mode === 'demo' ? Math.min(cursor, series.length - 1) : series.length - 1;
  const current = idx >= 0 ? series[idx] : null;

  const derived = useMemo(() => {
    if (!current || idx < 0) {
      return { warning: false, forecast: { kind: 'nodata' } as Forecast, reasons: [] as Explanation[], f: null as Facts | null };
    }
    return {
      // without data there is nothing to warn about
      warning: !current.gap && isWarning(series, idx, profile, weights),
      forecast: forecast(series, idx, profile, weights),
      reasons: explain(series, idx),
      f: facts(series, idx, profile),
    };
  }, [current, idx, series, profile, weights]);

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
      addWarning({ id: `w-${Date.now()}`, at: new Date().toISOString(), level: lvl, ...(mode === 'demo' ? { synthetic: true } : {}) });
    }
    prevWarn.current = derived.warning;
  }, [derived.warning, derived.reasons, derived.f, current, playing, mode, t, addWarning]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const setMode = useCallback(
    (m: Mode) => {
      setPlayingRaw(false);
      setSpace(m === 'demo' ? 'demo' : 'real');
    },
    [setSpace],
  );
  const setManualHr = useCallback((value: number) => setManual({ value, at: Date.now() }), []);
  const setContext = useCallback((tags: ContextTag[]) => setContextState({ tags, at: Date.now() }), []);
  const featuresAt = useCallback(
    (ms: number): Features | undefined => {
      if (mode === 'demo') return current && idx > 30 ? featureVector(series, idx, profile) : undefined;
      if (!live.series.length || live.at === null) return undefined;
      const time = live.series[live.series.length - 1].t - (live.at - ms) / 60_000;
      return featuresBefore(live.series, time, profile);
    },
    [mode, current, idx, series, profile, live],
  );

  const value: DayCtx = {
    mode,
    setMode,
    ready: mode === 'live' || demoSeries.length > 0,
    error: mode === 'demo' ? error : null,
    retry,
    scenario,
    setScenario,
    series,
    cursor: idx,
    setCursor,
    playing,
    setPlaying,
    fast,
    setFast,
    crossings: mode === 'demo' ? crossings : [],
    current,
    state: stateOf(current?.level ?? 0),
    warning: derived.warning,
    forecast: derived.forecast,
    reasons: derived.reasons,
    facts: derived.f,
    quality: mode === 'live' ? quality_ : null,
    mic,
    heart,
    manualHr: manual?.value ?? null,
    setManualHr,
    context: context?.tags ?? null,
    setContext,
    featuresAt,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDay(): DayCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDay outside DayProvider');
  return c;
}
