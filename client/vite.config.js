import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Keeps the client and the API on one origin, so the session cookie works
    // without CORS.
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:5000' },
  },
});
