import admin from 'firebase-admin';

let initialized = false;

let loggedVerifyHint = false;

export function getFirebaseAdmin() {
  if (!initialized) {
    const projectId =
      process.env.GCLOUD_PROJECT ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      process.env.FIREBASE_PROJECT_ID ||
      undefined;
    admin.initializeApp(projectId ? { projectId } : undefined);
    initialized = true;
    if (!projectId && String(process.env.NODE_ENV ?? '').trim() !== 'production') {
      console.warn(
        '[auth] GCLOUD_PROJECT is unset — Firebase ID token verification may fail locally. Set GCLOUD_PROJECT=therabbithole-491011 in server/.env and run `gcloud auth application-default login`.',
      );
    }
  }
  return admin;
}

/**
 * @returns {Promise<import('firebase-admin/auth').DecodedIdToken | null>}
 */
export async function verifyFirebaseIdToken(token) {
  const raw = String(token || '').trim();
  if (!raw) return null;
  try {
    const decoded = await getFirebaseAdmin().auth().verifyIdToken(raw);
    return decoded;
  } catch (err) {
    if (String(process.env.NODE_ENV ?? '').trim() !== 'production') {
      console.warn('[auth] verifyIdToken failed:', err?.code || err?.message);
      if (!loggedVerifyHint) {
        loggedVerifyHint = true;
        console.warn(
          '[auth] Signed-in users will stay on the guest quota until verification works. Fix: `gcloud auth application-default login`, GCLOUD_PROJECT=therabbithole-491011 in server/.env, restart server.',
        );
      }
    }
    return null;
  }
}