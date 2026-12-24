import { createContext, use, useCallback, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { env } from '../env';

export interface SessionUser {
  uid: string;
  name: string;
}

type AuthState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; user: SessionUser };
type AuthAction = { type: 'signedIn'; user: SessionUser } | { type: 'signedOut' };

interface AuthActions {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Lấy ID token mới (Firebase tự làm mới khi sắp hết hạn). */
  getToken: () => Promise<string>;
}

// Split Context: component chỉ cần nút đăng nhập không bị render lại khi user đổi, và ngược lại.
const AuthStateContext = createContext<AuthState | null>(null);
const AuthActionsContext = createContext<AuthActions | null>(null);

function reducer(_state: AuthState, action: AuthAction): AuthState {
  return action.type === 'signedIn' ? { status: 'signedIn', user: action.user } : { status: 'signedOut' };
}

const STUB_KEY = 's3t-stub-user';
const STUB_USER: SessionUser = { uid: 'sv-uit-01', name: 'Sinh viên thử' };

/** Firebase modular SDK chỉ được tải khi thật sự dùng (giảm bundle cho chế độ thử). */
async function firebaseAuth() {
  const [{ initializeApp, getApps }, auth] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    });
  return { auth, instance: auth.getAuth(app) };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, { status: 'loading' });

  useEffect(() => {
    if (env.VITE_AUTH_MODE === 'stub') {
      const saved = sessionStorage.getItem(STUB_KEY);
      dispatch(saved ? { type: 'signedIn', user: STUB_USER } : { type: 'signedOut' });
      return;
    }
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    void firebaseAuth().then(({ auth, instance }) => {
      if (cancelled) return;
      unsubscribe = auth.onAuthStateChanged(instance, (u) =>
        dispatch(u ? { type: 'signedIn', user: { uid: u.uid, name: u.displayName ?? 'Người dùng' } } : { type: 'signedOut' }),
      );
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const signIn = useCallback(async () => {
    if (env.VITE_AUTH_MODE === 'stub') {
      sessionStorage.setItem(STUB_KEY, '1');
      dispatch({ type: 'signedIn', user: STUB_USER });
      return;
    }
    const { auth, instance } = await firebaseAuth();
    await auth.signInWithPopup(instance, new auth.GoogleAuthProvider());
  }, []);

  const signOut = useCallback(async () => {
    if (env.VITE_AUTH_MODE === 'stub') {
      sessionStorage.removeItem(STUB_KEY);
      dispatch({ type: 'signedOut' });
      return;
    }
    const { auth, instance } = await firebaseAuth();
    await auth.signOut(instance);
  }, []);

  const getToken = useCallback(async () => {
    if (env.VITE_AUTH_MODE === 'stub') {
      if (!sessionStorage.getItem(STUB_KEY)) throw new Error('Bạn cần đăng nhập trước.');
      // Header HTTP chỉ nhận ISO-8859-1, nên tên tiếng Việt phải mã hoá (server giải mã lại).
      return `stub:${STUB_USER.uid}:${encodeURIComponent(STUB_USER.name)}`;
    }
    const { instance } = await firebaseAuth();
    if (!instance.currentUser) throw new Error('Bạn cần đăng nhập trước.');
    return instance.currentUser.getIdToken();
  }, []);

  const actions = useMemo(() => ({ signIn, signOut, getToken }), [signIn, signOut, getToken]);
  return (
    <AuthActionsContext value={actions}>
      <AuthStateContext value={state}>{children}</AuthStateContext>
    </AuthActionsContext>
  );
}

export function useAuthState(): AuthState {
  const ctx = use(AuthStateContext);
  if (!ctx) throw new Error('useAuthState phải nằm trong AuthProvider');
  return ctx;
}

export function useAuthActions(): AuthActions {
  const ctx = use(AuthActionsContext);
  if (!ctx) throw new Error('useAuthActions phải nằm trong AuthProvider');
  return ctx;
}
