import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rehman Agro Traders",
    short_name: "Rehman Agro",
    description:
      "Authorized dealer of FFC, Engro, and Fatima fertilizers, pesticides, and seeds — Kalar Wali, Tehsil Jatoi, Muzaffargarh.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f8fa",
    theme_color: "#0F2C3F",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
