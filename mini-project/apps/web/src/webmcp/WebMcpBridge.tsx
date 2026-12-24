import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useAuthActions } from '../auth/AuthProvider';
import { useConsent } from '../components/ConsentDialog';
import { WEBMCP_TOOL_NAMES, registerWebMcp } from './registerTools';
import { getModelContext } from './types';

interface WebMcpStatus {
  supported: boolean;
  tools: string[];
}
const WebMcpContext = createContext<WebMcpStatus>({ supported: false, tools: [] });

export function WebMcpBridge({ children }: { children: ReactNode }) {
  const { getToken } = useAuthActions();
  const askConsent = useConsent();
  const [status] = useState<WebMcpStatus>(() => ({ supported: getModelContext() !== null, tools: [...WEBMCP_TOOL_NAMES] }));

  // Effect chỉ đăng ký/huỷ đăng ký với trình duyệt (hệ thống bên ngoài), không setState.
  useEffect(() => registerWebMcp({ getToken, askConsent }).cleanup, [getToken, askConsent]);

  return <WebMcpContext value={status}>{children}</WebMcpContext>;
}

export const useWebMcpStatus = () => use(WebMcpContext);
