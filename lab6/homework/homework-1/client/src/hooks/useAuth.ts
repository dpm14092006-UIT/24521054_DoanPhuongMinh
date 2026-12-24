import { useEffect, useState } from 'react';
import type { AuthUserView } from '../lib/auth';
import { useServices } from '../lib/servicesContext';

export function useAuth(): { user: AuthUserView | null; ready: boolean } {
  const { auth } = useServices();
  const [state, setState] = useState<{ user: AuthUserView | null; ready: boolean }>({ user: null, ready: false });
  useEffect(() => auth.subscribe((user) => setState({ user, ready: true })), [auth]);
  return state;
}
