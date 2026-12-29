import type { MetadataRoute } from "next";

// Lets the site be added to a phone's home screen as an app. iPhones and iPads
// allow push notifications only from there.
export default function manifest(): MetadataRoute.Manifest {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

  return {
    name: "Geekway to the West",
    short_name: "Geekway",
    description: "Your Geekway to the West badges, games, and prizes.",
    start_url: `${basePath}/dashboard`,
    scope: `${basePath}/`,
    display: "standalone",
    background_color: "#002C5F",
    theme_color: "#002C5F",
    icons: [
      {
        src: `${basePath}/gw-square.png`,
        sizes: "1024x1024",
        type: "image/png",
      },
    ],
  };
}
