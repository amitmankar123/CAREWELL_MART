import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

export default defineConfig({
  plugins: [react()],
  root: '.',
  build: {
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        // React rarely changes, so returning visitors keep it cached across deploys.
        manualChunks: (id) =>
          /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id.replace(/\\/g, '/')) ? 'react' : undefined,
      },
    },
  },
});
