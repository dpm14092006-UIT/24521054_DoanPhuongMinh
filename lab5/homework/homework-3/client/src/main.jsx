import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider } from './context/AppProvider.jsx';
import { ConsentProvider } from './agent/ConsentProvider.jsx';
import { AuthProvider } from './context/AuthProvider.jsx';
import App from './App.jsx';
import './styles/Reels.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <AppProvider>
        <ConsentProvider>
          <App />
        </ConsentProvider>
      </AppProvider>
    </AuthProvider>
  </StrictMode>
);
