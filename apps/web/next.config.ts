import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  transpilePackages: ['@nomad/core', '@nomad/api-client'],
  serverExternalPackages: ['@supabase/supabase-js'],
};

export default nextConfig;
