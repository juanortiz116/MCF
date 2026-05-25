// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import netlify from '@astrojs/netlify';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://maricarmenfigueras.es',
  // hybrid: páginas públicas son static (SEO perfecto), admin/booking son SSR
  output: 'hybrid',
  adapter: netlify(),
  integrations: [
    sitemap({
      filter: (page) =>
        !page.includes('/admin') &&
        !page.includes('/api') &&
        !page.includes('/reservar/confirmacion'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
