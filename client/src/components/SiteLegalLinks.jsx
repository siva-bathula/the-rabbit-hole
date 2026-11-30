/** Footer links for AdSense / policy review (static HTML pages). */
export default function SiteLegalLinks({ className = '' }) {
  const linkClass = 'text-white/35 hover:text-white/65 underline-offset-2 hover:underline transition-colors';
  return (
    <nav
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] ${className}`}
      aria-label="Legal and contact"
    >
      <a href="/about.html" className={linkClass}>
        About
      </a>
      <span className="text-white/15" aria-hidden>
        ·
      </span>
      <a href="/privacy.html" className={linkClass}>
        Privacy
      </a>
      <span className="text-white/15" aria-hidden>
        ·
      </span>
      <a href="/terms.html" className={linkClass}>
        Terms
      </a>
      <span className="text-white/15" aria-hidden>
        ·
      </span>
      <a href="mailto:rabbithole.srk@gmail.com" className={linkClass}>
        Contact
      </a>
    </nav>
  );
}