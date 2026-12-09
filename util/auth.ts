import { NextAuthOptions } from 'next-auth'
import { PrismaAdapter } from '@next-auth/prisma-adapter'
import GoogleProvider from 'next-auth/providers/google'
import prisma from './prisma'
import { safeReturnTo } from './auth-redirect'

export const authConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET &&
  process.env.NEXTAUTH_SECRET && process.env.DATABASE_URL)

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database' },
  secret: process.env.NEXTAUTH_SECRET,
  providers: process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? [GoogleProvider({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  })] : [],
  pages: { signIn: '/signin', error: '/signin' },
  callbacks: {
    async session({ session, user }) {
      session.user = { id: user.id, name: user.name, email: user.email, image: user.image }
      return session
    },
    async redirect({ url, baseUrl }) {
      return new URL(safeReturnTo(url, baseUrl), baseUrl).href
    },
  },
  // Authentication diagnostics must not log credentials, tokens or full user records.
  logger: {
    error(code) { console.error(`[auth] ${code}`) },
    warn(code) { console.warn(`[auth] ${code}`) },
    debug() {},
  },
  // Signing in creates an app account/session only. Payments must not block login.
}
