import { auth } from "../exercise-2.1-auth-realtime/firebase.js";

export async function postMessageToApi(roomId, text, signal) {
  const user = auth?.currentUser;
  if (!user) throw new Error("Sign in with Google before sending a message.");

  const token = await user.getIdToken();
  const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/v2/chat`, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ roomId, text }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Message send failed (${response.status})`);
  return result;
}
