import { useCallback } from "react";
import { useWebMCP } from "use-webmcp-tool";
import { useAppDispatch, useAppState } from "../exercise-0.1-split-context/AppProvider.jsx";
import { auth } from "../exercise-2.1-auth-realtime/firebase.js";
import { postMessageToApi } from "../exercise-2.2-change-stream-chat/chatApi.js";
import ConsentDialog from "./ConsentDialog.jsx";
import { useConsentPrompt } from "./useConsentPrompt.js";

const inputSchema = {
  type: "object",
  properties: {
    roomId: { type: "string", enum: ["telemetry", "community"] },
    message: { type: "string", minLength: 1, maxLength: 2000 },
  },
  required: ["roomId", "message"],
  additionalProperties: false,
};

export default function useWebMcpChatTools() {
  const { user } = useAppState();
  const dispatch = useAppDispatch();
  const consent = useConsentPrompt();
  const previewConsent = useCallback(() => {
    void consent.requestUserInteraction({
      reason: "Local preview only; no network request will be made",
      roomId: "community",
      message: "Please review the telemetry evidence.",
      preview: true,
    });
  }, [consent.requestUserInteraction]);

  const toolState = useWebMCP({
    name: "sendSupportMessage",
    description: "Send a message to an appeal room after the signed-in user reviews and approves the exact text.",
    inputSchema,
    annotations: {
      readOnlyHint: false,
      untrustedContentHint: true,
      consequentialHint: true,
    },
    enabled: Boolean(user),
    async execute({ roomId, message }) {
      if (!auth?.currentUser) throw new Error("Sign in again before using the chat action.");
      if (!new Set(["telemetry", "community"]).has(roomId)) throw new Error("Select a valid chat room.");
      if (typeof message !== "string" || !message.trim() || message.trim().length > 2000) {
        throw new Error("Message must contain 1–2000 non-space characters.");
      }

      const client = { requestUserInteraction: consent.requestUserInteraction };
      const approved = await client.requestUserInteraction({
        reason: "Review an agent message before posting",
        roomId,
        message: message.trim(),
      });
      if (!approved) throw new Error("Action canceled by the user.");

      const savedMessage = await postMessageToApi(roomId, message.trim());
      dispatch({ type: "APPEND_MESSAGE", payload: savedMessage });
      return { success: true, roomId, messageId: savedMessage._id };
    },
  });

  const label = !toolState.supported
    ? "Chat agent tool unavailable"
    : !user
      ? "Sign in to enable chat tool"
      : toolState.error
        ? "Chat tool registration failed"
        : toolState.registered
          ? "Consent-gated chat tool ready"
          : "Registering chat tool…";

  return {
    status: <span className="webmcp-status" role="status">{label}</span>,
    dialog: <ConsentDialog request={consent.request} dialogRef={consent.dialogRef} onDecision={consent.finish} />,
    previewConsent,
  };
}
