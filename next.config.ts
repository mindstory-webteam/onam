import type { NextConfig } from "next";
<<<<<<< HEAD
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },

  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.sanity.io" }],
  },

  async redirects() {
    return [
      {
        source: "/:path*",
        has: [
          {
            type: "header",
            key: "host",
            value: "www.21fiftyone.com",
          },
        ],
        destination: "https://21fiftyone.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
=======

const nextConfig: NextConfig = {
  /* config options here */
};

export default nextConfig;
>>>>>>> f57a0649ac636ecde1c97cbc3de15df82fb57b05
