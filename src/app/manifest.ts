import { tEn } from "@/lib/i18n/translate";
import type { MetadataRoute } from "next";

/**
 * The web app manifest (served at /manifest.webmanifest; Next links it itself). The app icon is the orange ring (the logo's "o", --signal
 * #F0633A) on the warm off-white #FAF8F5 – "any" 192/512 and "maskable" 512 full-bleed for Android's masks (public/icons/).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Simpulo",
    short_name: "Simpulo",
    description: tEn("og.tagline"),
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#FAF8F5",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
