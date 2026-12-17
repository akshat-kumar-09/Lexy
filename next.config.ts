import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
];

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  images: {
    remotePatterns: [{ protocol: "https", hostname: "img.clerk.com", pathname: "/**" }],
  },
  /** Old addresses from before the rebuild still land somewhere sensible. */
  async redirects() {
    return [
      { source: "/dive", has: [{ type: "query", key: "word", value: "(?<w>.+)" }], destination: "/word/:w", permanent: false },
      { source: "/dive", destination: "/discover", permanent: false },
      { source: "/lexicon", destination: "/words", permanent: false },
      { source: "/:old(metaphors|daily)", destination: "/discover", permanent: false },
      { source: "/discover/metaphors", destination: "/discover", permanent: false },
      { source: "/:old(sharpen|phrases)", destination: "/play", permanent: false },
      { source: "/practice/:old(sharpen|phrase)", destination: "/play", permanent: false },
      { source: "/scribble", destination: "/practice/write", permanent: false },
      { source: "/today", destination: "/practice/recall", permanent: false },
      { source: "/practice", destination: "/play", permanent: false },
      { source: "/start", destination: "/settings", permanent: false },
      { source: "/:old(articulate|voice)", destination: "/play", permanent: false },
      { source: "/land", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
