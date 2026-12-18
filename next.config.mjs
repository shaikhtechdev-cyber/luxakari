/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  async redirects() {
    // The MASCON form first went out at /mascon-2026; keep that link working.
    return [{ source: "/mascon-2026", destination: "/events/mascon2026", permanent: true }];
  },
};

export default nextConfig;
