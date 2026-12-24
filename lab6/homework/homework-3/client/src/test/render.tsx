import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ServicesContext } from '../hooks/useSession';
import type { Api } from '../lib/api';
import { noAuth, type AuthAdapter } from '../lib/auth';
import { fakeApi } from './fixtures';

export function renderWith(ui: ReactElement, services: { api?: Api; auth?: AuthAdapter } = {}) {
  const value = { api: services.api ?? fakeApi(), auth: services.auth ?? noAuth };
  return render(<ServicesContext value={value}>{ui}</ServicesContext>);
}
