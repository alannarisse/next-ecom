import './globals.css'
import Nav from './components/Nav'
import { getShopSession } from '@/util/session'
import AuthProvider from './components/AuthProvider'
import Hydrate from './components/Hydrate'
import { Bubblegum_Sans, Lato } from 'next/font/google'

const bubblegum = Bubblegum_Sans({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-bubblegum' })
const lato = Lato({
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '700'],
  variable: '--font-lato'
})

export const metadata = {
  title: 'Robot+Monkey',
  description: 'Artworks and objects from Robot+Monkey. Prototype store.',
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getShopSession()
  return (
    <html lang="en" className={`${lato.variable} ${bubblegum.variable}`}  >
      <body className="font-lato px-4">
        <AuthProvider session={session}>
        <Hydrate>
        <Nav />
        NOTE! This is only a prototype. These items aren't currently for sale!
        {children}
        </Hydrate>
        </AuthProvider>
      </body>
    </html>
  )
}
