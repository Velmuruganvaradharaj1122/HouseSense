import { defineConfig } from "vite";

export default defineConfig({
  root: ".",
  publicDir: "public",
  server: {
    port: 5173,
    proxy: {
      "/config": "http://127.0.0.1:8806",
      "/run": "http://127.0.0.1:8806",
      "/api": "http://127.0.0.1:8806",
    },
  },
  esbuild: {
    drop: ["console", "debugger"],
    legalComments: "none",
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    minify: "esbuild",
    cssMinify: true,
    target: "es2020",
    reportCompressedSize: true,
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        entryFileNames: "assets/b-[hash].js",
        chunkFileNames: "assets/c-[hash].js",
        assetFileNames: "assets/s-[hash][extname]",
      },
    },
  },
});
