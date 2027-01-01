export default function ThemeToggle({ dark, onToggle }) {
  return (
    <button className="v2-theme" dir="ltr" role="switch" aria-checked={dark} aria-label="الوضع الليلي" onClick={onToggle}>
      <span>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
          <path d={dark ? "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4z" : "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11z"} />
        </svg>
      </span>
    </button>
  );
}
