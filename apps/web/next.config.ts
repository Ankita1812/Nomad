import type { NextConfig } from 'next';

const isStaticExport = process.env.STATIC_EXPORT === '1';

const nextConfig: NextConfig = {
  devIndicators: false,
  transpilePackages: ['@nomad/core', '@nomad/api-client'],
  serverExternalPackages: ['@supabase/supabase-js'],
  ...(isStaticExport
    ? {
        output: 'export',
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
