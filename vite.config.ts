import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Workers AI tourne toujours chez Cloudflare : en local, seulement avec MAHAI_IA=1 (et wrangler
    // connecté). Sans, le serveur démarre hors ligne et la correction de copie échoue proprement.
    cloudflare({ viteEnvironment: { name: "ssr" }, remoteBindings: process.env.MAHAI_IA === "1" }),
    tailwindcss(),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
});
