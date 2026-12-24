import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createServer, defineConfig, type Plugin } from "vite";

/** Writes the finished words into the page, so that they can be read before, and without, any script. */
function words(): Plugin {
  return {
    name: "words", apply: "build",
    transformIndexHtml: { order: "pre", async handler(html) {
      const server = await createServer({ configFile: false, logLevel: "error", appType: "custom", plugins: [react()], optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } });
      try { const { render } = await server.ssrLoadModule("/src/server.tsx"); return html.replace("<!--words-->", () => render()); } finally { await server.close(); }
    } },
  };
}

/** The two faces of the first screen, fetched before the styles ask for them. */
const fonts = (): Plugin => ({
  name: "fonts", transformIndexHtml: { order: "pre", handler: () => ["cairn-sans", "iosevka-400"].map((f) => ({ tag: "link", injectTo: "head", attrs: { rel: "preload", as: "font", type: "font/woff2", crossorigin: "", href: `/src/fonts/${f}.woff2` } })) },
});

/* Addresses are relative, so the page works at the root of the site and in any folder. */
export default defineConfig({ base: "./", plugins: [words(), fonts(), react(), tailwindcss()], build: { assetsDir: "assets/page" } });
