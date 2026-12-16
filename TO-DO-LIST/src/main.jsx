import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/design-system.css';
import App from './App';
import QuickAddWindow from './quick/QuickAddWindow';
import { hydrateFromDisk } from './utils/storage';

const root = createRoot(document.getElementById('root'));
const isQuickWindow = window.location.hash === '#quick';

if (isQuickWindow) {
  // The global quick-add window only reads settings (theme + categories); it never saves.
  document.documentElement.classList.add('is-quick-window');
  const load = window.electronAPI?.getQuickSettings?.() ?? Promise.resolve(null);
  load
    .catch(() => null)
    .then((res) => {
      root.render(
        <React.StrictMode>
          <QuickAddWindow initialSettings={res?.settings} />
        </React.StrictMode>
      );
    });
} else {
  // Load the desktop data file first so the initial render already has saved data.
  hydrateFromDisk().finally(() => {
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  });
}
