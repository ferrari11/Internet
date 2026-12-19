import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/gmail.send',
] as const;

let cachedAuth: Auth | null = null;
let cachedProvider: GoogleAuthProvider | null = null;

function getSafeFirebaseAuth(): Auth | null {
  if (cachedAuth) return cachedAuth;
  try {
    if (!firebaseConfig?.apiKey || !firebaseConfig?.authDomain) {
      return null;
    }
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    cachedAuth = getAuth(app);
    return cachedAuth;
  } catch {
    return null;
  }
}

function getGoogleProvider(): GoogleAuthProvider {
  if (!cachedProvider) {
    const provider = new GoogleAuthProvider();
    for (const scope of SCOPES) {
      provider.addScope(scope);
    }
    provider.setCustomParameters({ prompt: 'select_account' });
    cachedProvider = provider;
  }
  return cachedProvider;
}

// Flag to avoid race condition while sign-in popup is active
let isSigningIn = false;
// Strictly in-memory OAuth access token cache (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export interface GoogleAuthResult {
  user: User;
  accessToken: string;
}

export function initGoogleAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
) {
  const auth = getSafeFirebaseAuth();
  if (!auth) {
    cachedAccessToken = null;
    onAuthFailure?.();
    return () => {};
  }

  let settled = false;
  const fallbackTimer = window.setTimeout(() => {
    if (!settled) {
      settled = true;
      onAuthFailure?.();
    }
  }, 3500);

  try {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user: User | null) => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        if (user) {
          if (cachedAccessToken) {
            onAuthSuccess?.(user, cachedAccessToken);
          } else if (!isSigningIn) {
            cachedAccessToken = null;
            onAuthFailure?.();
          }
        } else {
          cachedAccessToken = null;
          onAuthFailure?.();
        }
      },
      () => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        cachedAccessToken = null;
        onAuthFailure?.();
      },
    );

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  } catch {
    window.clearTimeout(fallbackTimer);
    cachedAccessToken = null;
    onAuthFailure?.();
    return () => {};
  }
}

export async function signInWithGoogleSheets(): Promise<GoogleAuthResult> {
  const auth = getSafeFirebaseAuth();
  if (!auth) {
    throw new Error(
      'Dịch vụ đăng nhập Google chưa sẵn sàng trên môi trường này. Vui lòng đăng nhập bằng mật khẩu quản trị.',
    );
  }
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, getGoogleProvider());
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Không nhận được mã truy cập Google Sheets từ tài khoản Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearGoogleAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogle(): Promise<void> {
  cachedAccessToken = null;
  const auth = getSafeFirebaseAuth();
  if (auth) {
    await auth.signOut().catch(() => undefined);
  }
}
