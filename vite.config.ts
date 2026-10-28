import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cashflowApiPlugin } from './server/apiPlugin';

export default defineConfig({
  plugins: [react(), cashflowApiPlugin()],
  server: {
    port: 5173,
    host: true,
  },
});

