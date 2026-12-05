const DEVELOPER_EMAIL = 'rabbithole.srk@gmail.com';

export function developerMailtoHref(subject = 'The Rabbit Hole feedback') {
  return `mailto:${DEVELOPER_EMAIL}?subject=${encodeURIComponent(subject)}`;
}

export default function ContactDeveloperButton({
  className = '',
  compact = false,
  onActivate,
  tourId,
}) {
  return (
    <a
      href={developerMailtoHref()}
      data-toolbar-tour={tourId || undefined}
      onClick={() => onActivate?.()}
      title={compact ? 'Contact developer' : undefined}
      className={`rh-toolbar-contact ${compact ? 'px-2 py-1.5' : 'px-4 py-2'} ${className}`}
    >
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
        />
      </svg>
      {compact ? (
        <span className="sr-only">Contact developer</span>
      ) : (
        'Contact developer'
      )}
    </a>
  );
}
