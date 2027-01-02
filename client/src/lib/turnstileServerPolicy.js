const POLICY_STORAGE_KEY = 'rh-turnstile-server-policy-v2';

let cachedPolicy = null;
let policyPromise = null;

function readStoredPolicy() {
  try {
    const raw = sessionStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p !== 'object' || p === null) return null;
    return p;
  } catch {
    return null;
  }
}

function writeStoredPolicy(policy) {
  try {
    sessionStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(policy));
  } catch {
    /* ignore */
  }
}

/** Server `/api/build-info` Turnstile flags (cached for the tab). */
export async function getServerTurnstilePolicy() {
  if (cachedPolicy) return cachedPolicy;
  const stored = readStoredPolicy();
  if (stored) {
    cachedPolicy = stored;
    return stored;
  }
  if (!policyPromise) {
    policyPromise = fetch('/api/build-info')
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        const fromInfo = data?.turnstile;
        if (fromInfo && typeof fromInfo === 'object') {
          const policy = {
            verificationDisabled: Boolean(fromInfo.verificationDisabled),
            widgetProofRequired: Boolean(fromInfo.widgetProofRequired),
          };
          cachedPolicy = policy;
          writeStoredPolicy(policy);
          return policy;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        policyPromise = null;
      });
  }
  return policyPromise;
}

export function applyTurnstileSessionPolicyFromResponse(data) {
  if (!data || typeof data !== 'object') return;
  if (typeof data.widgetProofRequired !== 'boolean') return;
  const policy = {
    verificationDisabled: !data.widgetProofRequired,
    widgetProofRequired: data.widgetProofRequired,
  };
  cachedPolicy = policy;
  writeStoredPolicy(policy);
}