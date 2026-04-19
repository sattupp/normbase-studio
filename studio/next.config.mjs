/** @type {import('next').NextConfig} */
const BACKEND = process.env.BACKEND_URL ?? 'http://127.0.0.1:8000'
const nextConfig = {
  async rewrites() {
    return [
      { source: '/api/health', destination: `${BACKEND}/health` },
      { source: '/api/v1/:path*', destination: `${BACKEND}/api/v1/:path*` },
    ]
  },
}
export default nextConfig
