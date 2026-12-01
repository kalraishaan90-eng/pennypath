/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'virtual:en-boot' {
  const bootLocale: Record<string, unknown>;
  export default bootLocale;
}
