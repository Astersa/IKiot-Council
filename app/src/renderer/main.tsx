import React from 'react';
import { createRoot } from 'react-dom/client';
import '@xterm/xterm/css/xterm.css';
import './styles.css';
import { App } from './App';

const el = document.getElementById('root');
if (el) {
  // No StrictMode: its dev double-mount would start the terminal twice and drop Claude's first output.
  createRoot(el).render(<App />);
}
