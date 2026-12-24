// Session state: who is signed in and whether the API treats them as an admin.
import { createContext, useContext, useEffect, useState } from 'react';
import type { Api } from '../lib/api';
import type { AuthAdapter, SessionUser } from '../lib/auth';
import type { Me } from '../lib/schemas';

export interface Session {
  user: SessionUser | null;
  me: Me | null;
}

export function useSessionState(auth: AuthAdapter, api: Api): Session {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => auth.onChange(setUser), [auth]);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      if (!user) {
        setMe(null);
        return;
      }
      try {
        const value = await api.me();
        if (!cancelled) setMe(value);
      } catch {
        if (!cancelled) setMe(null);
      }
    };
    void refresh();
    return () => {
      cancelled = true;
    };
  }, [user, api]);

  return { user, me };
}

export interface AppServices {
  api: Api;
  auth: AuthAdapter;
}

export const ServicesContext = createContext<AppServices | null>(null);

export function useServices(): AppServices {
  const value = useContext(ServicesContext);
  if (!value) throw new Error('ServicesContext is missing');
  return value;
}
