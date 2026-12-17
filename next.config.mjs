import path from "node:path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(import.meta.dirname),
  webpack: (config) => {
    config.resolve.alias["@"] = path.resolve(import.meta.dirname, "src");
    return config;
  },
};

export default nextConfig;
