export function Footer() {
  return (
    <footer className="border-t border-rule bg-ivory">
      <div className="mx-auto flex max-w-[1160px] flex-col gap-2 px-5 py-5 text-[12px] text-slate-ink sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>
          <span className="font-semibold text-navy">BriefReady</span> — Team ScopeSignal · CodeAtScale Hackathon
        </p>
        <p>
          Scope readiness &amp; traceable clarifications · Developed with AI coding-assistant support under team review.
        </p>
      </div>
    </footer>
  );
}
