import {
  isRelatedResourceLink,
  relatedConceptExploreTopic,
  relatedConceptLabel,
} from '../lib/explanationRelated.js';

export default function RelatedConceptChips({ related, onExplore }) {
  if (!Array.isArray(related) || related.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {related.map((rel, i) => {
        const label = relatedConceptLabel(rel);
        if (!label) return null;

        if (isRelatedResourceLink(rel)) {
          return (
            <a
              key={`${rel.url}-${i}`}
              href={rel.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rh-explain-related-chip inline-flex items-center gap-1 no-underline"
            >
              <span className="truncate max-w-[14rem]">{label}</span>
              <span className="opacity-60" aria-hidden>
                ↗
              </span>
            </a>
          );
        }

        return (
          <button
            key={`${label}-${i}`}
            type="button"
            onClick={() => onExplore?.(relatedConceptExploreTopic(rel))}
            className="rh-explain-related-chip"
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}