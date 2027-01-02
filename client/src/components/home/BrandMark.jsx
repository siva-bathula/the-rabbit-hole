/** Rabbit-hole brand dot used in headers (matches redesign mockups). */
export default function BrandMark({ size = 'md', className = '' }) {
  const box =
    size === 'sm'
      ? 'w-7 h-7'
      : size === 'lg'
        ? 'w-8 h-8'
        : 'w-7 h-7 sm:w-8 sm:h-8';
  const inner =
    size === 'sm' ? 'w-3 h-1.5' : 'w-3.5 h-2';

  return (
    <span
      className={`${box} rounded-full bg-brand-100 dark:bg-brand-600/30 flex items-center justify-center ring-1 ring-brand-200 dark:ring-brand-500/40 shrink-0 ${className}`}
      aria-hidden
    >
      <span
        className={`${inner} rounded-full bg-slate-900 dark:bg-brand-200 translate-y-0.5`}
      />
    </span>
  );
}