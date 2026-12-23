/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  async redirects() {
    // The MASCON form lives at /mascon-2026. It briefly moved to /events/mascon2026,
    // so send any links shared from that address (form and entry pages) back here.
    return [
      { source: "/events/mascon2026", destination: "/mascon-2026", permanent: false },
      { source: "/events/mascon2026/:path*", destination: "/mascon-2026/:path*", permanent: false },
      // Madinah report (Jan 2027) sent in the MASCON thank-you email. Temporary, so the PDF can be swapped later.
      { source: "/ksa/report/madinah-jan-2027", destination: "/reports/luxakari-madinah-report-jan-2027.pdf", permanent: false },
    ];
  },
};

export default nextConfig;
