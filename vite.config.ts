import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',includeAssets:[],manifest:{name:'Tarnished Companion',short_name:'Tarnished',description:'A local-first Elden Ring playthrough companion',theme_color:'#0d0e0c',background_color:'#0d0e0c',display:'standalone',start_url:'/'},workbox:{navigateFallback:'index.html'}})]});
