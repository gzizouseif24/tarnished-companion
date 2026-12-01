import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({
  plugins:[react(),VitePWA({registerType:'autoUpdate',includeAssets:[],manifest:{name:'Tarnished Companion',short_name:'Tarnished',description:'A local-first Elden Ring playthrough companion',theme_color:'#0d0e0c',background_color:'#0d0e0c',display:'standalone',start_url:'/'},workbox:{navigateFallback:'index.html',maximumFileSizeToCacheInBytes:4*1024*1024,
    // Map tiles are large and local-only: cache each tile the first time it is viewed instead of precaching all of them.
    globIgnores:['maps/**'],runtimeCaching:[{urlPattern:({url}:{url:URL})=>url.pathname.startsWith('/maps/'),handler:'CacheFirst',options:{cacheName:'map-tiles',expiration:{maxEntries:8000}}}]}})],
  // Don't watch generated/cached folders: ~13,000 map tiles and pipeline cache files would slow the dev server (especially on Windows).
  server:{watch:{ignored:['**/public/maps/**','**/dist/**','**/pipeline/**','**/maps-download/**']}},
  // The complete reference datasets are bundled on purpose so the app works offline after first load.
  build:{chunkSizeWarningLimit:1600},
  // Only this project's tests; never run tests from cached third-party sources under pipeline/.cache.
  test:{include:['src/**/*.test.ts'],setupFiles:['src/test-setup.ts']},
});
