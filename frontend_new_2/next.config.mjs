/** @type {import('next').NextConfig} */
const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:7000";

export default {
  reactStrictMode: true,
  skipMiddlewareUrlNormalize: true,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: `${backendUrl}/api/:path*` },
        { source: "/p/:path*", destination: `${backendUrl}/p/:path*` },
      ],
      fallback: [
        { source: "/:path*", destination: `${backendUrl}/:path*` },
      ],
    };
  },
};
