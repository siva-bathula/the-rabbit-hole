/**
 * Inline notice for API failures — theme-aware (light + dark).
 */
export default function RequestNotice({
  kind = 'error',
  title,
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}) {
  if (!message) return null;

  const isSafety = kind === 'content_safety';
  const isSensitive = kind === 'sensitive_topic';
  const isSelfHarmSupport = kind === 'self_harm_support';
  const isRateLimit = kind === 'rate_limit';
  const isWarn = isSafety || isSensitive || isSelfHarmSupport || isRateLimit;
  const heading =
    title ||
    (isSafety
      ? 'Misuse warning'
      : isSensitive
        ? 'Sensitive topic'
        : isSelfHarmSupport
          ? 'You deserve support'
          : isRateLimit
            ? 'Slow down a moment'
            : null);

  const variantClass = isWarn ? 'rh-request-notice--warn' : 'rh-request-notice--error';

  return (
    <div
      className={`rh-request-notice ${variantClass} rounded-xl p-4 text-sm ${className}`}
      role="alert"
    >
      <div className="flex gap-3">
        <svg
          className="w-5 h-5 flex-shrink-0 mt-0.5 opacity-90"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden
        >
          {isWarn ? (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z"
            />
          ) : (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          )}
        </svg>
        <div className="min-w-0 flex-1">
          {heading && (
            <p className="rh-request-notice__title font-semibold leading-snug mb-1.5">{heading}</p>
          )}
          <p className="leading-relaxed">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rh-request-notice__retry mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              {retryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}