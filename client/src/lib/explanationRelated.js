/** Live API explain uses string labels; lucky HTML export uses { url, title } resource links. */

export function relatedConceptLabel(rel) {
  if (typeof rel === 'string') return rel.trim();
  if (rel && typeof rel === 'object') {
    const title = rel.title ?? rel.label;
    if (typeof title === 'string' && title.trim()) return title.trim();
    if (typeof rel.url === 'string' && rel.url.trim()) return rel.url.trim();
  }
  return '';
}

export function relatedConceptExploreTopic(rel) {
  const label = relatedConceptLabel(rel);
  return label;
}

export function isRelatedResourceLink(rel) {
  return Boolean(rel && typeof rel === 'object' && typeof rel.url === 'string' && rel.url.trim());
}