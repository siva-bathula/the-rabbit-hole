export default function ActionStatusOverlay({ message, fading, bannerOffset = false }) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-1/2 z-[55] -translate-x-1/2 pointer-events-none transition-opacity ease-out duration-[1800ms]
        max-sm:top-[calc(env(safe-area-inset-top,0px)+5.5rem)]
        sm:top-[4.75rem]
        ${bannerOffset ? 'max-sm:top-[calc(env(safe-area-inset-top,0px)+8rem)] sm:top-[6.25rem]' : ''}
        ${fading ? 'opacity-0' : 'opacity-100'}`}
    >
      <p className="rh-action-toast">{message}</p>
    </div>
  );
}