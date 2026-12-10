import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Media keeps one src from upload on. Published, the file is in public/media and is served before this rewrite is
  // tried. Still a draft, it isn't, so the request goes to the signed-in-only handler that reads the private store.
  rewrites: async () => [{ source: "/media/:slug/:name", destination: "/api/edit/media/:slug/:name" }],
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
