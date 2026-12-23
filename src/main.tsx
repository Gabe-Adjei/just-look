// Entry point: loads the fonts and styles, and mounts the app.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import './styles.css';
import App from './App';

// A reload starts the journey again from the top (or at a bookmarked reading
// week), so the browser shouldn't put the old scroll position back.
history.scrollRestoration = 'manual';

// Show focus rings on the full-screen scenes only for keyboard users.
const root = document.documentElement;
window.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' || e.key.startsWith('Arrow') || e.key === ' ') root.classList.add('using-keyboard');
});
window.addEventListener('pointerdown', () => root.classList.remove('using-keyboard'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
