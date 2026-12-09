/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@kicksvault/ui'],
  async rewrites() {
    const target = (process.env.API_PROXY_TARGET || 'http://localhost:3001').replace(/\/$/, '');
    return [{ source: '/v1/:path*', destination: `${target}/v1/:path*` }];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ciwthgwyfjtjpohljiac.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
};
module.exports = nextConfig;
