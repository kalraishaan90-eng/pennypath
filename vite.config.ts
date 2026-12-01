/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Production CSP mirrors vercel.json exactly. It must stay in sync with it.
//
// - script-src 'self' only: the build emits external module scripts, no inline
//   scripts, and there are zero CDN scripts.
// - style-src allows 'unsafe-inline' (React style attributes + chart libs).
//   TODO: replace with nonces if we ever emit inline <style> blocks.
// - connect-src: 'self' plus api.mfapi.in (live mutual-fund NAV, see DECISIONS.md).
// - Supabase hosts are intentionally absent: this ships local-first. A
//   supabase-mode deployment must add them (documented in DECISIONS.md).
const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' fonts.googleapis.com; font-src 'self' fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self' https://api.mfapi.in; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none';";

const SECURITY_HEADERS = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(self), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), display-capture=(), browsing-topics=()',
  'X-Frame-Options': 'DENY'
};

// Dev-only: Vite's HMR client and React refresh inject inline scripts, so the
// dev server (never Vercel) needs 'unsafe-inline'. Production stays locked down.
const DEV_SECURITY_HEADERS = {
  ...SECURITY_HEADERS,
  'Content-Security-Policy': CONTENT_SECURITY_POLICY.replace(
    "script-src 'self';",
    "script-src 'self' 'unsafe-inline';"
  )
};

// Ensure the main stylesheet is queued ahead of JS modulepreloads in dist/index.html
const prioritizeStylesPlugin = () => ({
  name: 'prioritize-styles',
  apply: 'build' as const,
  enforce: 'post' as const,
  transformIndexHtml(html: string) {
    const stylesheets: string[] = [];
    const stripped = html.replace(/<link\s+rel="stylesheet"[^>]*>\s*/g, (match) => {
      stylesheets.push(match.trim());
      return '';
    });
    if (stylesheets.length === 0) return html;
    return stripped.replace(
      /<script\s+type="module"/,
      `${stylesheets.join('\n    ')}\n    <script type="module"`
    );
  },
});

// Expose only the minimal English keys required by the Landing / first-paint shell
// so initial landing boot doesn't bundle the full 58 KB translation catalog.
const enBootPlugin = () => {
  const virtualId = 'virtual:en-boot';
  const resolvedId = '\0virtual:en-boot';
  return {
    name: 'en-boot-locale',
    resolveId(id: string) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id: string) {
      if (id !== resolvedId) return null;
      const enPath = resolve(__dirname, 'src/i18n/locales/en.json');
      const full = JSON.parse(readFileSync(enPath, 'utf8')) as Record<string, unknown>;
      const slice: Record<string, unknown> = {};
      for (const key of ['common', 'landing', 'pwa', 'storage', 'offline', 'errors', 'nav']) {
        if (key in full) slice[key] = full[key];
      }
      return `export default ${JSON.stringify(slice)};`;
    },
  };
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    enBootPlugin(),
    prioritizeStylesPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico',
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-192x192.png',
        'pwa-maskable-512x512.png'
      ],
      manifest: {
        id: '/',
        name: 'PennyPath',
        short_name: 'PennyPath',
        lang: 'en',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        categories: ['finance', 'productivity', 'education'],
        description: 'Goal-first personal finance app for Indian students, homemakers, and first-job earners.',
        theme_color: '#0F414A',
        background_color: '#EFE8DF',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-maskable-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        // SPA navigations always resolve to the precached shell, so a route
        // never falls back to the network and breaks offline use.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // Versioned cache namespace: bump when the SW strategy changes so old
        // caches are dropped instead of lingering forever.
        cacheId: 'pennypath-pwa-v3',
        runtimeCaching: [
          {
            // Documents are intentionally NOT runtime-cached: serving a stale
            // index.html that points at deleted hashed assets is how users get
            // stuck on a white screen. Only immutable assets are cached here.
            urlPattern: ({ request }) =>
              request.destination === 'image' || request.destination === 'font',
            handler: 'CacheFirst',
            options: {
              cacheName: 'pennypath-assets-v3',
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
        ],
      }
    })
  ],
  server: {
    headers: DEV_SECURITY_HEADERS
  },
  preview: {
    headers: SECURITY_HEADERS
  },
  esbuild: {
    drop: mode === 'production' ? ['console', 'debugger'] : []
  },
  build: {
    minify: 'esbuild',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-') || id.includes('node_modules/victory-vendor')) {
            return 'vendor-charts';
          }
          if (id.includes('node_modules/@supabase/')) {
            return 'vendor-supabase';
          }
          if (id.includes('node_modules/i18next') || id.includes('node_modules/react-i18next')) {
            return 'vendor-i18n';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('node_modules/react-router')) {
            return 'vendor-router';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 15000,
  }
}))
