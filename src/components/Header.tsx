export function Header() {
  return (
    <header className="bg-navy text-ivory border-b border-navy-ink">
      <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-5 sm:px-8">
        <a
          href="#main-content"
          className="inline-flex items-center gap-2.5 rounded focus-visible:outline-lime"
          aria-label="BriefReady home"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="32" height="32" rx="6" fill="#1D2C40" />
            <path d="M8 9.5H20" stroke="#F7F5EE" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M8 15.5H24" stroke="#087E75" strokeWidth="2.4" strokeLinecap="round" />
            <path
              d="M8 21.5H15"
              stroke="#F7F5EE"
              strokeOpacity="0.55"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M19 22.2L21.5 24.7L25.5 19.8"
              stroke="#C4F55D"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[15px] font-bold tracking-tight text-ivory">
            Brief<span className="text-lime">Ready</span>
          </span>
        </a>

        <p className="text-xs tracking-wide text-ivory/70">
          <span className="hidden sm:inline">Team </span>ScopeSignal
          <span className="mx-2 text-ivory/35" aria-hidden="true">
            ·
          </span>
          CodeAtScale
        </p>
      </div>
    </header>
  );
}
