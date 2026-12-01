import { defineConfig } from "vite";

// Private admin console build. Same preview-host allowance as the public app
// so it can be previewed in hosted environments; production output is static.
export default defineConfig({
  server: {
    host: true,
    port: 3100,
    allowedHosts: [".e2b.app", "localhost"],
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});