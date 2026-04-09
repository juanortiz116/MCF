// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://juanortiz116.github.io',
  base: '/MCF',
  vite: {
    plugins: [tailwindcss()],
  },
});
