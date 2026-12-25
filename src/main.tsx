import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/kurale/400.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/literata/400.css';
import '@fontsource/literata/400-italic.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/shell.css';
import './styles/viz.css';
import './styles/pages.css';
import App from './App';
import "./motion.css";
import "./identity.css";

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
