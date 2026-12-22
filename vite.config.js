import { defineConfig } from 'vite'

export default defineConfig({
  build: { target: 'es2022' },
  plugins: [{ name: 'site-url', transformIndexHtml: html => html.replaceAll('%SITE%', process.env.URL ?? '') }],
})
