import type {NextConfig} from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  distDir: process.env.NODE_ENV === 'production' ? '.next' : '.next-dev',
  output: process.env.NODE_ENV === 'production' ? 'standalone' : undefined,
  outputFileTracingRoot: path.resolve(__dirname),
  reactStrictMode: true,
  allowedDevOrigins: [
    'ais-dev-qfrz3lbvazssjhpdvicwng-318587607109.europe-west1.run.app',
    'ais-pre-qfrz3lbvazssjhpdvicwng-318587607109.europe-west1.run.app',
    '**.run.app',
    'aistudio.google.com',
    '**.google.com',
  ],
  serverExternalPackages: ['node:sqlite'],
  turbopack: {},
  typescript: {
    ignoreBuildErrors: true,
  },
  // Allow access to remote image placeholder.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**', // This allows any path under the hostname
      },
    ],
  },
  transpilePackages: ['motion'],
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev) {
      config.devtool = false;
      if (process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      }
    }
    return config;
  },
};

export default nextConfig;
