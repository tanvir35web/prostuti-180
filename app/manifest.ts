import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "চাকরি প্রস্তুতি",
    short_name: "প্রস্তুতি",
    description: "১১-২০তম গ্রেড চাকরির পড়ার হিসাব",
    lang: "bn",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fafafb",
    theme_color: "#4f46e5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
