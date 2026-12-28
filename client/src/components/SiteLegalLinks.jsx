/** Footer links for AdSense / policy review (static HTML pages). */
export default function SiteLegalLinks({ className = '' }) {
  const linkClass =
    'rh-text-muted hover:opacity-100 underline-offset-2 hover:underline transition-colors';
  return (
    <nav
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] ${className}`}
      aria-label="Legal and contact"
    >
      <a href="/how-it-works.html" className={linkClass}>
        How it works
      </a>
      <span className="rh-text-muted opacity-50" aria-hidden>
        ·
      </span>
      <a href="/learn/" className={linkClass}>
        Topic guides
      </a>
      <span className="rh-text-muted opacity-50" aria-hidden>
        ·
      </span>
      <a href="/?lucky=1" className={linkClass}>
        I&apos;m Lucky
      </a>
      <span className="rh-text-muted opacity-50" aria-hidden>
        ·
      </span>
      <a href="/about.html" className={linkClass}>
        About
      </a>
      <span className="rh-text-muted opacity-50" aria-hidden>
        ·
      </span>
      <a href="/privacy.html" className={linkClass}>
        Privacy
      </a>
      <span className="rh-text-muted opacity-50" aria-hidden>
        ·
      </span>
      <a href="/terms.html" className={linkClass}>
        Terms
      </a>
      <span className="rh-text-muted opacity-50" aria-hidden>
        ·
      </span>
      <a href="mailto:rabbithole.srk@gmail.com" className={linkClass}>
        Contact
      </a>
    </nav>
  );
}