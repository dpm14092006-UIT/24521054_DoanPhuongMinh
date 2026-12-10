import { useEffect } from 'react';
import { useAppDispatch } from '../context/AppProvider.jsx';
import { useConsent } from '../agent/ConsentProvider.jsx';
import { createEvidenceTools } from '../agent/webmcpRegistry.js';
import { registerTools } from '../agent/modelContext.js';

// Đăng ký 3 tool khi component mount, gỡ khi unmount
export function useWebMcpTools() {
  const requestConsent = useConsent();
  const dispatch = useAppDispatch();

  useEffect(() => {
    const controller = new AbortController();
    const tools = createEvidenceTools({
      requestConsent,
      onAppealStaged: (draft) => dispatch({ type: 'APPEAL_STAGED', payload: draft }),
    });
    registerTools(tools, controller.signal);

    return () => controller.abort(); // gỡ tool => không để lại "tool ma"
  }, [requestConsent, dispatch]);
}
