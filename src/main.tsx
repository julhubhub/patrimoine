import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyAppearance, loadAppearance } from './theme/appearance';
import './theme/themes.css';
import './styles.css';

// Point d'entrée : affiche l'application dans la balise #root de index.html.
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Élément #root introuvable dans index.html');
}

// Thème choisi sur cet appareil, posé avant le premier affichage de l'application.
const appearance = loadAppearance();
applyAppearance(document.documentElement, appearance);

createRoot(rootElement).render(
  <StrictMode>
    <App initialAppearance={appearance} />
  </StrictMode>,
);
