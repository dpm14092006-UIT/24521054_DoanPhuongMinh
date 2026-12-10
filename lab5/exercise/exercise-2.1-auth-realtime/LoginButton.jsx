import { useEffect, useState } from "react";
import { LogIn, LogOut, UserRound } from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, firebaseReady, loginWithGoogle, logout } from "./firebase.js";
import { useAppDispatch, useAppState } from "../exercise-0.1-split-context/AppProvider.jsx";

export default function LoginButton() {
  const dispatch = useAppDispatch();
  const { user } = useAppState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auth) return undefined;
    return onAuthStateChanged(auth, (firebaseUser) => {
      dispatch({
        type: "SET_USER",
        payload: firebaseUser ? {
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || "Community member",
          email: firebaseUser.email || "",
        } : null,
      });
    });
  }, [dispatch]);

  async function handleSignIn() {
    setBusy(true);
    setError("");
    try {
      await loginWithGoogle();
    } catch (loginError) {
      setError(loginError.message || "Could not sign in with Google.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setError("");
    try {
      await logout();
    } catch (logoutError) {
      setError(logoutError.message || "Could not sign out.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-control">
      {user ? (
        <>
          <span className="auth-control__identity"><UserRound aria-hidden="true" size={15} /> {user.displayName}</span>
          <button className="quiet-button" type="button" onClick={handleSignOut} disabled={busy}>
            <LogOut aria-hidden="true" size={15} /> Sign out
          </button>
        </>
      ) : (
        <button className="primary-button" type="button" onClick={handleSignIn} disabled={!firebaseReady || busy} title={!firebaseReady ? "Configure Firebase browser values in .env" : undefined}>
          <LogIn aria-hidden="true" size={16} />
          {!firebaseReady ? "Firebase setup needed" : busy ? "Opening Google…" : "Continue with Google"}
        </button>
      )}
      {error && <span className="auth-control__error" role="alert">{error}</span>}
    </div>
  );
}
