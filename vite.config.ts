import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Configuration de Vite (assemblage du site) et de Vitest (tests automatiques).
export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : le site sera publié comme page Claude, pas à la racine d'un domaine.
  base: './',
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
