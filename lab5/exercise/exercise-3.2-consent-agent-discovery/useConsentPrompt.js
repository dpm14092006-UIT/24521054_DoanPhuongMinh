import { useCallback, useEffect, useRef, useState } from "react";

export function useConsentPrompt() {
  const [request, setRequest] = useState(null);
  const dialogRef = useRef(null);
  const resolveRef = useRef(null);

  const requestUserInteraction = useCallback((details) => new Promise((resolve) => {
    resolveRef.current?.(false);
    resolveRef.current = resolve;
    setRequest(details);
  }), []);

  const finish = useCallback((approved) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setRequest(null);
    if (dialogRef.current?.open) dialogRef.current.close(approved ? "approve" : "reject");
    resolve?.(approved);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (request && dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector("[data-consent-reject]")?.focus();
    }
    if (!request && dialog?.open) dialog.close("dismiss");
  }, [request]);

  useEffect(() => () => {
    resolveRef.current?.(false);
    resolveRef.current = null;
  }, []);

  return { request, dialogRef, requestUserInteraction, finish };
}
