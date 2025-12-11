import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Proxy API routes to Python backend, excluding prompts routes
      {
        source: '/api/((?!prompts).*)',
        destination: 'http://localhost:8001/api/$1',
      },
    ];
  },
};

export default nextConfig;
