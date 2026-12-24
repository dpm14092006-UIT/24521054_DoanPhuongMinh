import { createContext, useContext } from 'react';
import type { Api } from './api';
import type { AuthService } from './auth';
import type { UploadFn } from './directUpload';
import type { RealtimeFactory } from './realtime';

export interface Services {
  api: Api;
  auth: AuthService;
  upload: UploadFn;
  realtime: RealtimeFactory | null;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('ServicesContext provider is missing');
  return services;
}
