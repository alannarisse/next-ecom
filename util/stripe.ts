import Stripe from 'stripe'

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('STRIPE_SECRET_KEY is not configured.')
  const mockPort = process.env.SHOP_TEST_MODE === '1' && process.env.NODE_ENV !== 'production'
    ? Number(process.env.STRIPE_MOCK_PORT) : 0
  return new Stripe(key, {
    apiVersion: '2022-11-15',
    maxNetworkRetries: 1,
    timeout: 10000,
    ...(Number.isInteger(mockPort) && mockPort > 0 && mockPort < 65536
      ? { host: '127.0.0.1', port: mockPort, protocol: 'http' as const } : {}),
  })
}
