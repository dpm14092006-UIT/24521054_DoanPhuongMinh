import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!auth);

  // Firebase báo mỗi khi đăng nhập / đăng xuất / tải lại trang
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe; // dọn dẹp listener khi unmount
  }, []);

  const value = useMemo(
    () => ({
      user,
      authReady,
      canSignIn: Boolean(auth),
      signIn: () => signInWithPopup(auth, googleProvider),
      signOut: () => signOut(auth),
    }),
    [user, authReady]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx === null) throw new Error('useAuth phải nằm trong <AuthProvider>');
  return ctx;
}
