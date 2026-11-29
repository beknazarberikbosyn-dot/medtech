import { useEffect, useState } from 'react';

let push: ((m: string) => void) | null = null;
export function toast(m: string) {
  push?.(m);
}

export function Toaster() {
  const [msg, setMsg] = useState<{ m: string; k: number } | null>(null);
  useEffect(() => {
    push = (m) => setMsg({ m, k: Date.now() });
    return () => {
      push = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const id = window.setTimeout(() => setMsg(null), 3200);
    return () => window.clearTimeout(id);
  }, [msg]);
  return (
    <div aria-live="polite" role="status">
      {msg && (
        <div className="toast" key={msg.k}>
          {msg.m}
        </div>
      )}
    </div>
  );
}
