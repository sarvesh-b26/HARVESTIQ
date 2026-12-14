import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

// Held in memory only (never localStorage/sessionStorage)
let handleSessionToken: string | null = null;

export function setHandleSessionToken(token: string | null): void {
  handleSessionToken = token;
}

export function getHandleSessionToken(): string | null {
  return handleSessionToken;
}

export function setAdminSessionToken(token: string | null): void {
  setHandleSessionToken(token);
}

export function getAdminSessionToken(): string | null {
  return getHandleSessionToken();
}

export const signInWithGoogle = () => {
  handleSessionToken = null;
  return signInWithPopup(auth, googleAuthProvider);
};

export const logOut = async () => {
  handleSessionToken = null;
  await signOut(auth);
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (handleSessionToken) {
    headers.set('Authorization', `Bearer ${handleSessionToken}`);
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Please sign in to save changes to your account.');
    }
    const token = await user.getIdToken();
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export async function optionalAuthFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (handleSessionToken) {
    headers.set('Authorization', `Bearer ${handleSessionToken}`);
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
