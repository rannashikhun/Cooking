import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

const rendererRoot = path.resolve(__dirname, 'renderer');
const siteSrc = path.resolve(__dirname, '..', 'src');

/**
 * The site's admin screens build links to files on the site (recipe drafts,
 * pictures) from the page address. Inside the desktop app the page address is
 * this computer, so those helpers are swapped for versions that point at the
 * live site.
 */
function liveSiteAppBase(): Plugin {
  const shim = path.resolve(rendererRoot, 'shims', 'appBase.ts');
  return {
    name: 'desktop-live-site-app-base',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!importer || !/utils\/appBase(\.ts)?$/.test(source)) return null;
      if (!path.resolve(importer).startsWith(siteSrc)) return null;
      return shim;
    },
  };
}

export default defineConfig({
  root: rendererRoot,
  base: './',
  plugins: [liveSiteAppBase(), react(), tailwindcss()],
  build: {
    outDir: path.resolve(__dirname, 'app', 'renderer'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      input: {
        index: path.resolve(rendererRoot, 'index.html'),
        'google-login': path.resolve(rendererRoot, 'google-login.html'),
      },
    },
  },
});
