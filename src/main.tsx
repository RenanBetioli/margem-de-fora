import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Theme } from '@astryxdesign/core/theme';
import { defaultThemeSlug, themes } from './astryx-themes';
import './app.css';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Elemento raiz #root não encontrado.');

createRoot(rootElement).render(
  <StrictMode>
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <App />
    </Theme>
  </StrictMode>,
);
