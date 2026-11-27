import type { MetadataRoute } from "next";

/**
 * Web app manifest: lets customers put Healthila on their phone's home screen
 * (components/InstallApp.tsx). It opens full screen like an app; the UTM tag
 * shows those visits in analytics.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Healthila — Toko Buah Malang",
    short_name: "Healthila",
    description: "Buah segar, parcel buah, hampers, jus & dessert — delivery se-Malang.",
    start_url: "/?utm_source=homescreen&utm_medium=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbf8f1",
    theme_color: "#007045",
    lang: "id",
    icons: [
      { src: "/favicon_io/android-chrome-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/favicon_io/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
