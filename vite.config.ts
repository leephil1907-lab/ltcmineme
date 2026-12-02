import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Customer-facing SilverHash app. The dev server allows localhost plus any
// sandbox/preview subdomain (*.e2b.app) so the app can be previewed securely
// in hosted environments without exposing the production build config.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    allowedHosts: [".e2b.app", ".agent37.app", ".freebuff.site", "localhost"],
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    // Keep heavy shared libraries out of the entry chunk. Route components
    // are also split through React.lazy in App.tsx.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/')) return 'react-vendor';
          if (id.includes('/node_modules/@supabase/')) return 'supabase';
          if (id.includes('/node_modules/framer-motion/')) return 'motion';
        },
      },
    },
  },
});