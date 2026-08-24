/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow cross-origin images from Firebase Storage & backend
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      { protocol: "http",  hostname: "localhost" },
    ],
  },
  // Expose backend URL to the browser bundle safely
  env: {
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000",
  },
};

export default nextConfig;
