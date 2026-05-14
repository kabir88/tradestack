/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@kicksvault/ui'],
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
