import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reading } from '../lib/live';

export type MeterStatus = 'idle' | 'starting' | 'on' | 'denied' | 'unsupported';

/**
 * Approximate sound level from the phone microphone (Web Audio API).
 * dBFS from the RMS of the time-domain signal, shifted by +94 dB so a quiet
 * room reads ~35–45 and a busy mall ~75–85. Uncalibrated: phones differ by
 * several dB, which is why the map shows relative levels, not norms.
 */
export function useNoiseMeter() {
  const [status, setStatus] = useState<MeterStatus>('idle');
  const [db, setDb] = useState<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const smooth = useRef<number | null>(null);
  /** Last level with its time. The model clock reads it; it does not trigger it. Sound is not recorded. */
  const latest = useRef<Reading | null>(null);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close();
    ctxRef.current = null;
    smooth.current = null;
    latest.current = null;
    setDb(null);
    setStatus((s) => (s === 'on' || s === 'starting' ? 'idle' : s));
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
      setStatus('unsupported');
      return;
    }
    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      let last = 0;
      const loop = (ts: number) => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length) || 1e-8;
        const val = Math.max(25, Math.min(110, 20 * Math.log10(rms) + 94));
        smooth.current = smooth.current === null ? val : smooth.current * 0.9 + val * 0.1;
        if (ts - last > 250) {
          setDb(Math.round(smooth.current));
          latest.current = { value: smooth.current, at: Date.now() };
          last = ts;
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
      setStatus('on');
    } catch {
      setStatus('denied');
    }
  }, []);

  useEffect(() => stop, [stop]);

  return { status, db, latest, start, stop };
}
