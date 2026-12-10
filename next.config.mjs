/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Alle media komt met een 1-jaar immutable cache uit de publieke GCS-bucket
    // (zie lib/media.ts). Optimalisatie via Vercel is daardoor niet nodig en
    // kost zo geen Image Optimization-quota.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',
        pathname: '/vera-valeur-media/**',
      },
      {
        protocol: 'https',
        hostname: 'muepppcaoiwzxgoamraa.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
    ],
  },
};
export default nextConfig;
