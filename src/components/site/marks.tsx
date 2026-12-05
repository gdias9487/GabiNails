export function ArrowOut() {
  return (
    <svg className="mark-arrow" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M4.5 11.5 11.5 4.5M6.2 4.5H11.5V9.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Instagram() {
  return (
    <svg className="mark-instagram" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.2" cy="6.8" r="1.05" fill="currentColor" />
    </svg>
  );
}

export function Sparkle() {
  return (
    <svg className="mark-sparkle" viewBox="0 0 80 80" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <path d="M40 6v68M6 40h68" />
        <path d="M14 14l52 52M66 14 14 66" />
      </g>
    </svg>
  );
}
