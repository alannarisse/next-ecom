/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    // ignoreBuildErrors: true, // Removed for safety
  },
  images: {
    domains: ['lh3.googleusercontent.com', 'files.stripe.com'],
  }
}

module.exports = nextConfig
