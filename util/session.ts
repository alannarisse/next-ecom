import { getServerSession } from 'next-auth'
import { authOptions } from './auth'

export async function getShopSession() {
  try { return await getServerSession(authOptions) }
  catch {
    console.error('[auth] SESSION_UNAVAILABLE')
    return null
  }
}
