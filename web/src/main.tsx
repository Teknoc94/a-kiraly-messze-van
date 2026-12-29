import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/latin-600.css'; import '@fontsource/cormorant-garamond/latin-ext-600.css';
import '@fontsource/spectral/latin-400.css'; import '@fontsource/spectral/latin-ext-400.css';
import '@fontsource/source-sans-3/latin-400.css'; import '@fontsource/source-sans-3/latin-ext-400.css'; import '@fontsource/source-sans-3/latin-600.css'; import '@fontsource/source-sans-3/latin-ext-600.css';
import './jatek/stilus.css';
import { App } from './jatek/App';
createRoot(document.getElementById('app')!).render(<App />);
