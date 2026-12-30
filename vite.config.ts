import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { localCoursesDevPlugin } from './vite-local-courses.mjs';

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone';

  return {
    base: isStandalone ? './' : '/',
    plugins: [
      react(),
      localCoursesDevPlugin(),
      ...(isStandalone
        ? [viteSingleFile()]
        : [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: ['icon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'apple-touch-icon.png'],
              manifest: {
                name: 'RoadFlow — Roadmaps de Tecnologia',
                short_name: 'RoadFlow',
                description: 'Acompanhamento offline-first de roadmaps de estudo em tecnologia.',
                theme_color: '#1E1E1E',
                background_color: '#F5F6FA',
                display: 'standalone',
                start_url: '/',
                icons: [
                  {
                    src: 'pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                  },
                  {
                    src: 'pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any maskable',
                  },
                ],
              },
              workbox: {
                globPatterns: ['**/*.{js,css,html,ico,png,svg,json}'],
                maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
                navigateFallbackDenylist: [/^\/api\//],
              },
            }),
          ]),
    ],
    build: {
      outDir: isStandalone ? 'dist-standalone' : 'dist',
      emptyOutDir: true,
    },
  };
});
