import { useState } from 'react';
import { useAuth } from '../context/AuthProvider.jsx';

export function AuthButton() {
  const { user, authReady, canSignIn, signIn, signOut } = useAuth();
  const [error, setError] = useState(null);

  if (!authReady || !canSignIn) return null;

  async function handleSignIn() {
    setError(null);
    try {
      await signIn();
    } catch (err) {
      // Người dùng tự đóng popup thì không coi là lỗi
      if (err.code !== 'auth/popup-closed-by-user') setError('Đăng nhập thất bại, thử lại nhé.');
    }
  }

  if (user) {
    return (
      <div className="auth-box">
        <span className="auth-name">{user.displayName ?? user.email}</span>
        <button type="button" className="btn" onClick={signOut}>Đăng xuất</button>
      </div>
    );
  }

  return (
    <div className="auth-box">
      <button type="button" className="btn btn--primary" onClick={handleSignIn}>
        Đăng nhập Google
      </button>
      {error && <span role="alert" className="form-error">{error}</span>}
    </div>
  );
}
