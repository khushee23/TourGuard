import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      // Socket.IO's default handshake path. Without this, the client's
      // io('/') call connects to the Vite dev server (5173) instead of the
      // API server (5000), so it never actually establishes a connection -
      // real-time SOS/admin notifications silently fail to work in dev.
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
      },
    },
  },
});
