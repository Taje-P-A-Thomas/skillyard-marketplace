import type { MetadataRoute } from "next";

/** Lets people add the app to their phone's home screen and open it full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Skillyard · hire local talent in Jamaica",
    short_name: "Skillyard",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F8F6",
    theme_color: "#059669",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
