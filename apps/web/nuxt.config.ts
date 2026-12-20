import tailwindcss from '@tailwindcss/vite'

const themeInitScript = `(() => {
  try {
    const saved = localStorage.getItem('cloudbudget_theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    }
  } catch {}
})();`

export default defineNuxtConfig({
  compatibilityDate: '2026-09-01',
  ssr: false,
  devtools: { enabled: true },
  modules: ['@pinia/nuxt'],
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: {
    public: { apiBase: 'http://localhost:4000' },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      title: 'CloudBudget | Gastos y Presupuestos',
      meta: [
        { name: 'description', content: 'Control de ingresos, gastos y presupuestos mensuales en la nube' },
        { name: 'theme-color', content: '#3629B7' },
      ],
      script: [
        { innerHTML: themeInitScript, tagPosition: 'head' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', type: 'image/png', href: '/icon-192.png' },
        { rel: 'apple-touch-icon', href: '/icon-192.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap',
        },
      ],
    },
  },
})
