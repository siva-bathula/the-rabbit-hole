/**
 * Wikipedia row in Resources — blinking placeholder while /api/wikipedia loads.
 */
export default function WikipediaResourceRow({ wikipedia, loading }) {
  if (loading) {
    return (
      <div
        className="rh-explain-resource-link rh-wiki-resource-placeholder pointer-events-none"
        aria-busy="true"
        aria-label="Loading Wikipedia link"
      >
        <span className="rh-explain-resource-icon">W</span>
        <span className="flex-1 flex items-center gap-2 min-w-0">
          <span className="rh-text-muted text-sm shrink-0">Wikipedia —</span>
          <span className="rh-wiki-placeholder-bar h-3 flex-1 max-w-[12rem] rounded-md" />
        </span>
      </div>
    );
  }

  if (!wikipedia?.url) return null;

  return (
    <a
      href={wikipedia.url}
      target="_blank"
      rel="noopener noreferrer"
      className="rh-explain-resource-link group"
    >
      <span className="rh-explain-resource-icon">W</span>
      <span className="flex-1 truncate">Wikipedia — {wikipedia.title}</span>
      <svg className="rh-explain-resource-chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
      </svg>
    </a>
  );
}