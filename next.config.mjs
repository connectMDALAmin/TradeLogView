/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Type errors stop the build, so a broken change can never go live.
  typescript: { ignoreBuildErrors: false },
  // No ESLint config in this project yet; the type check and tests run in CI instead.
  eslint: { ignoreDuringBuilds: true },
  // The old vercel.app address sends visitors (and Google) to the real domain.
  // Preview deployments use other hostnames, so they are not affected.
  // Store screenshots can be read by other sites (Microsoft Partner Center uploads them from here).
  async headers() {
    return [{ source: '/media/store/:path*', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }] }];
  },
  async redirects() {
    return [{ source: '/developer', destination: '/', permanent: false }, { source: '/app/admin', destination: '/admin', permanent: false }, {
      source: '/:path*',
      has: [{ type: 'host', value: 'tradelogview.vercel.app' }],
      destination: 'https://tradelogview.com/:path*',
      permanent: true,
    }];
  },
};
export default nextConfig;
