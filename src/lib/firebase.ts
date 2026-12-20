import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const FIREBASE_RUNTIME_CONFIG = {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
  oAuthClientId: firebaseConfig.oAuthClientId,
};

function validateFirebaseConfig(): void {
  const missing: string[] = [];
  if (!firebaseConfig.apiKey) missing.push('apiKey');
  if (!firebaseConfig.authDomain) missing.push('authDomain');
  if (!firebaseConfig.projectId) missing.push('projectId');
  if (!firebaseConfig.appId) missing.push('appId');
  if (!firebaseConfig.firestoreDatabaseId) missing.push('firestoreDatabaseId');
  if (missing.length > 0) {
    console.error('[LifeHub Firebase] Missing required config fields:', missing.join(', '));
  }
}

validateFirebaseConfig();

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db: Firestore = createFirestoreInstance();
export const auth = getAuth(app);
export const storage = getStorage(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('profile');
googleProvider.addScope('email');
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

let persistenceReadyPromise: Promise<void> | null = null;
export function ensureAuthPersistence(): Promise<void> {
  if (!persistenceReadyPromise) {
    persistenceReadyPromise = setPersistence(auth, browserLocalPersistence).catch((err) => {
      console.warn('[LifeHub Auth] Could not set browserLocalPersistence:', err);
    });
  }
  return persistenceReadyPromise;
}

export function isLikelyMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

export interface MappedAuthError {
  code: string;
  message: string;
  canRetryWithRedirect: boolean;
}

export function mapFirebaseAuthError(error: unknown): MappedAuthError {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : 'auth/unknown';
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message)
      : String(error);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'unknown-origin';

  console.error('[LifeHub Auth Diagnostics]', {
    code,
    rawMessage,
    origin: currentOrigin,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    oAuthClientId: firebaseConfig.oAuthClientId || '(not set)',
  });

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `This domain (${currentOrigin}) is not authorized in Firebase Authentication. Add this host to Firebase Console -> Authentication -> Settings -> Authorized domains.`,
        canRetryWithRedirect: false,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'This sign-in method is currently disabled in Firebase Authentication settings. Try Google Sign-In or contact support.',
        canRetryWithRedirect: false,
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message:
          'An account already exists with this email address. Switch to Sign In or reset your password.',
        canRetryWithRedirect: false,
      };
    case 'auth/user-not-found':
      return {
        code,
        message:
          'No account was found for that email address. Check the spelling or create a new account.',
        canRetryWithRedirect: false,
      };
    case 'auth/invalid-email':
      return {
        code,
        message: 'Please enter a valid email address.',
        canRetryWithRedirect: false,
      };
    case 'auth/missing-password':
      return {
        code,
        message: 'Please enter your password to continue.',
        canRetryWithRedirect: false,
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'This account has been disabled. Contact LifeHub support if you believe this is an error.',
        canRetryWithRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'Your browser blocked the Google sign-in popup. Allow popups for this site or use Redirect Sign-In below.',
        canRetryWithRedirect: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Sign-in window was closed before finishing. Click Sign In to try again.',
        canRetryWithRedirect: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Previous sign-in popup was cancelled because another request started.',
        canRetryWithRedirect: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          'Network error while contacting Authentication servers. Check your internet connection or VPN and retry.',
        canRetryWithRedirect: true,
      };
    case 'auth/invalid-api-key':
      return {
        code,
        message:
          'Firebase API key is invalid or restricted for this referrer. Verify API key restrictions in Google Cloud Console.',
        canRetryWithRedirect: false,
      };
    case 'auth/invalid-oauth-client-id':
      return {
        code,
        message:
          'The Google OAuth Client ID is invalid or does not match this Firebase project configuration.',
        canRetryWithRedirect: false,
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        message:
          'Browser storage or third-party cookies are blocked. Enable cookies/site storage to sign in.',
        canRetryWithRedirect: false,
      };
    case 'auth/requires-recent-login':
      return {
        code,
        message:
          'For security reasons, please confirm your sign-in again before completing this sensitive change.',
        canRetryWithRedirect: false,
      };
    case 'auth/weak-password':
      return {
        code,
        message: 'Please choose a stronger password with at least 6 characters.',
        canRetryWithRedirect: false,
      };
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return {
        code,
        message: 'The email or password entered did not match. Please check and try again.',
        canRetryWithRedirect: false,
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Too many requests right now. Please wait a moment and try again.',
        canRetryWithRedirect: false,
      };
    default:
      return {
        code,
        message: rawMessage || 'Unable to complete authentication request right now.',
        canRetryWithRedirect: true,
      };
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isFirestoreOfflineOrNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message)
      : String(error || '')
  ).toLowerCase();

  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'auth/network-request-failed' ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline') ||
    msg.includes('network-request-failed') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('fetching auth token failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('transport errored')
  );
}

let connectionVerified = false;
export type FirestoreConnectionStatus = 'ok' | 'offline' | 'error';

export function resetFirestoreConnectionCache(): void {
  connectionVerified = false;
}

export async function testFirestoreConnection(force = false): Promise<FirestoreConnectionStatus> {
  if (connectionVerified && !force) return 'ok';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    connectionVerified = false;
    return 'offline';
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionVerified = true;
    return 'ok';
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code).toLowerCase()
        : '';
    const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();

    // Expected when online: Firestore rules deny reads on 'test/connection', confirming backend reachability.
    if (
      code.includes('permission-denied') ||
      msg.includes('permission-denied') ||
      msg.includes('missing or insufficient permissions')
    ) {
      connectionVerified = true;
      return 'ok';
    }

    connectionVerified = false;
    if (isFirestoreOfflineOrNetworkError(error)) {
      console.warn('Firestore connection check: client is currently offline or reconnecting.');
      return 'offline';
    }

    console.error('Firestore connection check failed:', error);
    return 'error';
  }
}

export function mapFirebaseStorageError(
  error: unknown,
  context: 'avatar' | 'workspace'
): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const raw = error instanceof Error ? error.message : String(error || '');
  const lower = `${code} ${raw}`.toLowerCase();

  if (lower.includes('storage/unauthorized')) {
    return context === 'avatar'
      ? 'Firebase Storage blocked this avatar upload. Make sure your email is verified and storage.rules is deployed in Firebase Console.'
      : 'Firebase Storage denied this upload. Verify your email address and confirm storage.rules is deployed in Firebase Console.';
  }
  if (lower.includes('storage/bucket-not-found') || lower.includes('storage/project-not-found')) {
    return 'Firebase Storage bucket is not activated yet for this project. Enable Storage in Firebase Console and deploy storage.rules.';
  }
  if (lower.includes('storage/unauthenticated')) {
    return 'Your session expired before uploading. Please sign in again and retry.';
  }
  if (lower.includes('storage/retry-limit-exceeded')) {
    return 'Upload timed out due to network interruption. Check your connection and try again.';
  }
  if (lower.includes('storage/canceled')) {
    return 'Upload was cancelled.';
  }
  return raw || (context === 'avatar' ? 'Unable to upload profile photo.' : 'Upload failed. Please try again.');
}

