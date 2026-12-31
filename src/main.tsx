import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

try {
  if (window.localStorage.getItem('highbee_theme_mode') === 'dark') {
    document.documentElement.classList.add('highbee-dark');
  }
} catch {
  // ignore storage restriction
}

createRoot(document.getElementById('root')!).render(<App />);
