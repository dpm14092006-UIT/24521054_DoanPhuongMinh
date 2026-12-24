// Người dùng giả cho test. Không có trong bản build thật.
type FakeUser = { uid: string; displayName: string; getIdToken: () => Promise<string> };
const user: FakeUser = { uid: 'u1', displayName: 'Minh (demo)', getIdToken: async () => 'fake-token-u1' };
const listeners = new Set<(u: FakeUser | null) => void>();

export const auth = {
  currentUser: user as FakeUser | null,
  onAuthStateChanged(next: (u: FakeUser | null) => void) {
    listeners.add(next);
    queueMicrotask(() => next(auth.currentUser));
    return () => { listeners.delete(next); };
  },
};
export async function login() {}
export async function logout() {}

// Only bundled by vite.e2e.config.ts: model an account switch while a request is in flight.
window.addEventListener('lab6-test-auth', (event) => {
  const { uid } = (event as CustomEvent<{ uid: string | null }>).detail;
  auth.currentUser = uid ? { uid, displayName: `${uid} (demo)`, getIdToken: async () => `fake-token-${uid}` } : null;
  for (const next of listeners) next(auth.currentUser);
});
