export function Logo({ sub }: { sub?: string }) {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="logo__mark">
        <path d="M5 9.5 Q16 6 27 9.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M7.5 14 H24.5 L22.6 26.2 Q22.3 28 20.5 28 H11.5 Q9.7 28 9.4 26.2 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M8.6 21 H23.4 L22.6 26.2 Q22.3 28 20.5 28 H11.5 Q9.7 28 9.4 26.2 Z" fill="currentColor" opacity="0.55" />
      </svg>
      <span className="logo__word">Tynysh</span>
      {sub && <span className="logo__sub">{sub}</span>}
    </span>
  );
}
