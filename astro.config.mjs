// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: process.env.SITE || 'https://maricarmenfigueras.es',
  base: process.env.BASE || '/',
  vite: {
    plugins: [tailwindcss()],
  },
});
