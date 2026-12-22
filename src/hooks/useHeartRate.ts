import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reading } from '../lib/live';

export type HrStatus = 'idle' | 'connecting' | 'on' | 'denied' | 'unsupported';

/* Minimal Web Bluetooth typings (not in lib.dom). */
interface BtCharacteristic extends EventTarget {
  value?: DataView;
  startNotifications(): Promise<BtCharacteristic>;
}
interface BtDevice extends EventTarget {
  name?: string;
  gatt?: {
    connect(): Promise<{
      getPrimaryService(s: string): Promise<{ getCharacteristic(c: string): Promise<BtCharacteristic> }>;
    }>;
    disconnect(): void;
    connected: boolean;
  };
}
interface BtNavigator {
  bluetooth?: { requestDevice(o: unknown): Promise<BtDevice> };
}

/**
 * Parses the standard Heart Rate Measurement characteristic (0x2A37):
 * flags byte, 8- or 16-bit bpm, optional energy, optional RR intervals (1/1024 s).
 */
export function parseHeartRate(v: DataView): { bpm: number; rr: number[] } {
  const flags = v.getUint8(0);
  const is16 = flags & 0x1;
  let i = 1;
  const bpm = is16 ? v.getUint16(i, true) : v.getUint8(i);
  i += is16 ? 2 : 1;
  if (flags & 0x8) i += 2; // energy expended
  const rr: number[] = [];
  if (flags & 0x10) {
    for (; i + 1 < v.byteLength; i += 2) rr.push((v.getUint16(i, true) / 1024) * 1000);
  }
  return { bpm, rr };
}

export function rmssd(rr: number[]): number | null {
  if (rr.length < 3) return null;
  let s = 0;
  for (let i = 1; i < rr.length; i++) s += (rr[i] - rr[i - 1]) ** 2;
  return Math.sqrt(s / (rr.length - 1));
}

export function useHeartRate() {
  const [status, setStatus] = useState<HrStatus>(() =>
    typeof navigator !== 'undefined' && (navigator as unknown as BtNavigator).bluetooth ? 'idle' : 'unsupported',
  );
  const [hr, setHr] = useState<number | null>(null);
  const [hrv, setHrv] = useState<number | null>(null);
  const [device, setDevice] = useState<string | null>(null);
  const devRef = useRef<BtDevice | null>(null);
  const rrBuf = useRef<number[]>([]);
  /** Last values with their time. The model clock reads them; they do not trigger it. */
  const latest = useRef<{ hr: Reading | null; hrv: Reading | null }>({ hr: null, hrv: null });

  const clear = useCallback(() => {
    latest.current = { hr: null, hrv: null };
    rrBuf.current = [];
    setHr(null);
    setHrv(null);
  }, []);

  const disconnect = useCallback(() => {
    devRef.current?.gatt?.disconnect();
    devRef.current = null;
    setStatus((s) => (s === 'unsupported' ? s : 'idle'));
    clear();
  }, [clear]);

  const connect = useCallback(async () => {
    const bt = (navigator as unknown as BtNavigator).bluetooth;
    if (!bt) {
      setStatus('unsupported');
      return;
    }
    setStatus('connecting');
    try {
      const dev = await bt.requestDevice({ filters: [{ services: ['heart_rate'] }] });
      devRef.current = dev;
      setDevice(dev.name ?? 'HR');
      const server = await dev.gatt!.connect();
      const svc = await server.getPrimaryService('heart_rate');
      const ch = await svc.getCharacteristic('heart_rate_measurement');
      ch.addEventListener('characteristicvaluechanged', (e) => {
        const v = (e.target as BtCharacteristic).value;
        if (!v) return;
        const { bpm, rr } = parseHeartRate(v);
        // 0 bpm means the sensor lost contact, not a stopped heart
        if (bpm < 25) return;
        const at = Date.now();
        latest.current.hr = { value: bpm, at };
        setHr(bpm);
        if (rr.length) {
          rrBuf.current = [...rrBuf.current, ...rr].slice(-30);
          const r = rmssd(rrBuf.current);
          if (r) {
            latest.current.hrv = { value: Math.round(r), at };
            setHrv(Math.round(r));
          }
        }
      });
      dev.addEventListener('gattserverdisconnected', () => {
        setStatus('idle');
        clear();
      });
      await ch.startNotifications();
      setStatus('on');
    } catch {
      setStatus('denied');
    }
  }, [clear]);

  useEffect(() => () => devRef.current?.gatt?.disconnect(), []);

  return { status, hr, hrv, device, latest, connect, disconnect };
}
