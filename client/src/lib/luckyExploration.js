export const LUCKY_QUERY_PARAM = 'lucky';
export const LUCKY_SESSION_FLAG = 'luckyExploration';

export function isLuckyExploreRequest(search = window.location.search) {
  const params = new URLSearchParams(search);
  return params.get(LUCKY_QUERY_PARAM) === '1';
}

export function clearLuckyExploreQuery() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(LUCKY_QUERY_PARAM)) return;
  url.searchParams.delete(LUCKY_QUERY_PARAM);
  const next = `${url.pathname}${url.search}${url.hash}` || '/';
  window.history.replaceState({}, '', next);
}

export async function fetchLuckyExploration() {
  const res = await fetch('/api/lucky', { credentials: 'same-origin', cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Could not load the lucky exploration');
  }
  if (!data?.snapshot?.graphData?.nodes?.length) {
    throw new Error('Lucky exploration is empty');
  }
  return data;
}

export function findLuckySession(sessions) {
  if (!Array.isArray(sessions)) return null;
  return (
    sessions.find((s) => s?.luckyExploration && s.graphData?.nodes?.length) || null
  );
}
