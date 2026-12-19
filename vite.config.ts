import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dev-server exposure is opt-in via environment so the committed config
// is safe on shared networks by default (binds localhost only):
//   VITE_DEV_HOST=0.0.0.0 VITE_ALLOWED_HOSTS=.e2b.app npm run dev
const devHost = process.env.VITE_DEV_HOST || undefined;
const allowedHosts = process.env.VITE_ALLOWED_HOSTS?.split(",")
  .map((host) => host.trim())
  .filter(Boolean);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  server: {
    host: devHost,
    allowedHosts: allowedHosts?.length ? allowedHosts : undefined,
  },
  preview: {
    host: devHost,
    allowedHosts: allowedHosts?.length ? allowedHosts : undefined,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
