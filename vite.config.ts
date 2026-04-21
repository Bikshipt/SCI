import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {sciApiPlugin} from './src/server/vitePlugin';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  for (const key of [
    'DEMO_MODE',
    'PYTHON_SERVICE_URL',
    'REDIS_URL',
    'FRED_API_KEY',
    'NOAA_TOKEN',
    'EIA_API_KEY',
    'GEMINI_API_KEY',
    'APP_URL',
  ]) {
    if (env[key] && !process.env[key]) {
      process.env[key] = env[key];
    }
  }
  return {
    plugins: [react(), tailwindcss(), sciApiPlugin()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
