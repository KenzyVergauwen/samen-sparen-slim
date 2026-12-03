export function Logo() {
  return (
    <div className="flex items-center gap-2">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 9h14l-1.2 10.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 9Z" /><path d="M8 9V7a4 4 0 0 1 8 0v2" /><path d="M12 13v4" />
        </svg>
      </div>
      <span className="font-display text-xl font-extrabold tracking-tight">Potjes</span>
    </div>
  );
}
