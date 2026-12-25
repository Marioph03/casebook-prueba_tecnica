import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Las partes que Next.js puede preparar se adelantan. Las consultas de sesión y datos esperan a la petición.
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["pdfjs-dist"],
  // Turbopack pasa los archivos CSS por el cargador que genera las utilidades de Tailwind.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
