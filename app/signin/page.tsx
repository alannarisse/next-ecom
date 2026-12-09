import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { authConfigured } from '@/util/auth'
import { getShopSession } from '@/util/session'
import { safeReturnTo } from '@/util/auth-redirect'
import SignInForm from './SignInForm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Sign in | Robot+Monkey' }

export default async function SignIn({ searchParams }: { searchParams: { callbackUrl?: string; error?: string } }) {
  const storedDestination = cookies().get('__Secure-next-auth.callback-url')?.value || cookies().get('next-auth.callback-url')?.value
  const callbackUrl = safeReturnTo(searchParams.callbackUrl || storedDestination, process.env.NEXTAUTH_URL)
  const session = await getShopSession()
  if (session?.user?.id) redirect(callbackUrl)
  return <main><SignInForm callbackUrl={callbackUrl} error={searchParams.error} configured={authConfigured} /></main>
}
