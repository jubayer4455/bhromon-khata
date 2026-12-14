import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const srcDir = decodeURIComponent(new URL("./src", import.meta.url).pathname).replace(
  /^\/([A-Za-z]:)/,
  "$1"
);

export default defineConfig(({ mode }) => {
  const isAndroid = mode === "android";

  return {
    base: isAndroid ? "./" : "/",
    define: {
      "import.meta.env.VITE_APP_TARGET": JSON.stringify(isAndroid ? "android" : "web"),
    },
    plugins: [
      react(),
      tailwindcss(),
      !isAndroid &&
        VitePWA({
          registerType: "autoUpdate",
          includeAssets: ["favicon.svg", "icons/apple-touch-icon.png"],
          manifest: {
            name: "ভ্রমণ খাতা (TripMate)",
            short_name: "ভ্রমণ খাতা",
            description:
              "বন্ধুদের ভ্রমণের খরচ, জমার হিসাব ও অটো মীমাংসা—১০০% অফলাইন ও অন-ডিভাইস বাংলা অ্যাপ।",
            theme_color: "#2E6B4E",
            background_color: "#FAF7F0",
            display: "standalone",
            lang: "bn",
            start_url: "/dashboard",
            scope: "/",
            icons: [
              {
                src: "/icons/pwa-192x192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any",
              },
              {
                src: "/icons/pwa-512x512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any maskable",
              },
            ],
          },
          workbox: {
            globPatterns: ["**/*.{js,css,html,svg,png,woff,woff2}"],
            globIgnores: ["**/downloads/**"],
            navigateFallback: "/index.html",
            navigateFallbackDenylist: [/^\/downloads\//],
            maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          },
        }),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": srcDir,
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/test/setup.ts",
      css: false,
    },
  };
});
