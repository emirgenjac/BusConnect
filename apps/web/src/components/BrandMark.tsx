export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`grid h-9 w-9 place-items-center rounded-xl ${
          light ? "bg-white/12 text-sand" : "bg-navy text-sand"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <rect x="4" y="5" width="16" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M7 16.5V19M17 16.5V19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M4 11h16" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="8" cy="13.6" r="0.9" fill="currentColor" />
          <circle cx="16" cy="13.6" r="0.9" fill="currentColor" />
        </svg>
      </span>
      <span className="leading-none">
        <span
          className={`block text-[11px] font-semibold tracking-[0.18em] ${
            light ? "text-sand/70" : "text-copper"
          }`}
        >
          STEM LABS
        </span>
        <span
          className={`font-display text-xl ${light ? "text-white" : "text-ink"}`}
        >
          BusConnect
        </span>
      </span>
    </span>
  );
}
