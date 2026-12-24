// Người dùng giả cho test. Không có trong bản build thật.
const user = { uid: 'u1', displayName: 'Minh (demo)', getIdToken: async () => 'fake-token' };

export const auth = {
  currentUser: user,
  onAuthStateChanged(next: (u: typeof user) => void) {
    queueMicrotask(() => next(user));
    return () => {};
  },
};
export async function login() {}
export async function logout() {}
