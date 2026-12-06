import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './admin.css';

const root = document.getElementById('root');
if (!root) throw new Error('Thiếu thẻ <div id="root"> trong admin.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
