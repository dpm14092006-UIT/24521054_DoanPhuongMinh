import { useId, useState, type SubmitEvent } from 'react';
import { useServices, type Session } from '../hooks/useSession';

const textField = (data: FormData, name: string): string => {
  const v = data.get(name);
  return typeof v === 'string' ? v : '';
};

export function AuthBar({ session }: { session: Session }) {
  const { auth } = useServices();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const idField = useId();
  const pwField = useId();

  if (auth.kind === 'none') {
    return <p className="muted auth">Sign-in is not configured on this deploy, so the page is read-only.</p>;
  }

  if (session.user) {
    return (
      <div className="auth">
        <p>
          Signed in as <strong>{session.me?.name ?? session.user.email ?? session.user.uid}</strong>
          {session.me?.isAdmin ? ' (admin)' : ''}
        </p>
        <button type="button" className="btn btn--ghost" onClick={() => void auth.signOut()}>
          Sign out
        </button>
      </div>
    );
  }

  const onSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await auth.signIn(textField(data, 'identifier'), textField(data, 'password'));
    } catch (err) {
      setError(err instanceof Error && auth.kind === 'dev' ? err.message : 'Sign-in failed. Check your email and password.');
    } finally {
      setBusy(false);
    }
  };

  // Not awaited before the popup call: browsers only open it directly from the click.
  const onGoogle = () => {
    setError(null);
    auth.signInWithGoogle?.().catch(() => {
      setError('Google sign-in failed. Allow the pop-up and try again.');
    });
  };

  const dev = auth.kind === 'dev';
  return (
    <form className="auth auth--form" onSubmit={(e) => void onSubmit(e)} aria-label="Sign in">
      <div className="field">
        <label htmlFor={idField}>{dev ? 'Test user id' : 'Email'}</label>
        <input id={idField} name="identifier" type={dev ? 'text' : 'email'} autoComplete={dev ? 'off' : 'email'} required />
      </div>
      {!dev && (
        <div className="field">
          <label htmlFor={pwField}>Password</label>
          <input id={pwField} name="password" type="password" autoComplete="current-password" required />
        </div>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      {auth.signInWithGoogle && (
        <button type="button" className="btn btn--ghost" onClick={onGoogle}>
          Sign in with Google
        </button>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </form>
  );
}
