import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mustafa Kemal Hair Studio",
    short_name: "MK Hair Studio",
    description:
      "Kişiye özel saç kesimi, sakal tasarımı ve online randevu uygulaması.",
    start_url: "/",
    display: "standalone",
    background_color: "#1c070d",
    theme_color: "#1c070d",
    icons: [
      {
        src: "/media/mustafakemallogo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
