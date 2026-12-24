import { useId, useState, type FormEvent } from 'react';
import type { AuthUserView } from '../lib/auth';
import { useServices } from '../lib/servicesContext';
import { SignInSchema } from '../types/auth';

export function AuthPanel({ user, ready }: { user: AuthUserView | null; ready: boolean }) {
  const { auth } = useServices();
  const ids = { email: useId(), password: useId() };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!ready) return <p role="status">Checking sign-in…</p>;

  if (user) {
    return (
      <div className="auth">
        <p>
          Signed in as <strong>{user.displayName}</strong>
        </p>
        <button type="button" onClick={() => auth.signOut()}>
          Sign out
        </button>
      </div>
    );
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const form = SignInSchema.safeParse({ email, password });
    if (!form.success) {
      setError(form.error.issues[0]?.message ?? 'Check your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await auth.signIn(form.data.email, form.data.password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  // Called straight from the click so the browser does not block the pop-up.
  const onGoogle = () => {
    setError(null);
    auth.signInWithGoogle?.().catch(() => {
      setError('Google sign-in failed. Allow the pop-up and try again.');
    });
  };

  return (
    <form className="auth" onSubmit={onSubmit} noValidate aria-label="Sign in">
      <label htmlFor={ids.email}>Email</label>
      <input id={ids.email} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor={ids.password}>Password</label>
      <input id={ids.password} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      {auth.signInWithGoogle && (
        <button type="button" onClick={onGoogle}>
          Sign in with Google
        </button>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}
