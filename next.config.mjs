/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Type errors stop the build, so a broken change can never go live.
  typescript: { ignoreBuildErrors: false },
  // No ESLint config in this project yet; the type check and tests run in CI instead.
  eslint: { ignoreDuringBuilds: true },
};
export default nextConfig;
