/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
  // googleapis berukuran besar; jangan di-bundle ke sisi klien/edge
  serverExternalPackages: ["googleapis"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Catatan: JANGAN mempersempit Permissions-Policy untuk camera/geolocation,
          // karena halaman /presensi-guru mendelegasikannya ke iframe presensi.
        ],
      },
    ];
  },
};

export default nextConfig;
