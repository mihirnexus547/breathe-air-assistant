import React from 'react';
import { createRoot } from 'react-dom/client';
import Home from './App';
import './styles.css';
createRoot(document.getElementById('root')!).render(<Home />);
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
