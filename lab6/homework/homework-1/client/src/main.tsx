import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { createApi } from './lib/api';
import { signedOutAuth } from './lib/auth';
import { uploadDirect } from './lib/directUpload';
import { hasFirebase, hasPusher, readClientEnv } from './lib/env';
import { createFirebaseAuth } from './lib/firebaseAuth';
import { createPusherFactory } from './lib/realtime';
import { ServicesContext, type Services } from './lib/servicesContext';
import './styles/global.css';

const env = readClientEnv(import.meta.env);
const auth = hasFirebase(env) ? createFirebaseAuth(env) : signedOutAuth;
const services: Services = {
  api: createApi({ baseUrl: env.VITE_API_BASE_URL, getToken: auth.getIdToken }),
  auth,
  upload: uploadDirect,
  realtime: hasPusher(env) ? createPusherFactory(env.VITE_PUSHER_KEY, env.VITE_PUSHER_CLUSTER) : null,
};

// React 19 root API (no legacy ReactDOM.render).
const container = document.getElementById('root');
if (!container) throw new Error('Root container missing');
createRoot(container).render(
  <StrictMode>
    <ServicesContext value={services}>
      <App />
    </ServicesContext>
  </StrictMode>,
);
