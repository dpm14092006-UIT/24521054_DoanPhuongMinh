import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let authInstance;
let authInitializationFailed = false;

function getFirebaseAuth() {
  if (authInstance || authInitializationFailed) return authInstance;
  try {
    if (!getApps().length) {
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      initializeApp({
        credential: serviceAccount
          ? cert(JSON.parse(serviceAccount))
          : applicationDefault(),
      });
    }
    authInstance = getAuth();
    return authInstance;
  } catch (error) {
    authInitializationFailed = true;
    console.error("Firebase Admin could not initialize:", error.message);
    return null;
  }
}

export async function verifyFirebaseToken(req, res, next) {
  const authorization = req.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing Firebase ID token" });
  }

  const auth = getFirebaseAuth();
  if (!auth) return res.status(503).json({ error: "Firebase token verification is not configured" });

  try {
    req.user = await auth.verifyIdToken(authorization.slice(7));
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid Firebase ID token" });
  }
}
