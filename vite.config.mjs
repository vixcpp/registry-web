import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath, URL } from "node:url";
import { readFileSync } from "node:fs";

const developmentCertificate = process.env.VIX_REGISTRY_WEB_CERT;
const developmentKey = process.env.VIX_REGISTRY_WEB_KEY;
if (Boolean(developmentCertificate) !== Boolean(developmentKey))
  throw new Error("Set both VIX_REGISTRY_WEB_CERT and VIX_REGISTRY_WEB_KEY for HTTPS development");
const localHttps = developmentCertificate ? {
  cert: readFileSync(developmentCertificate),
  key: readFileSync(developmentKey),
} : undefined;

export default defineConfig({
  plugins: [vue()],
  base: "/",
  publicDir: "static",
  server: localHttps ? { https: localHttps, host: "localhost" } : {},
  preview: localHttps ? { https: localHttps, host: "localhost" } : {},
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
