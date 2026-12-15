import type { Metadata } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import type { ReactNode } from 'react'
import { Providers } from '@/components/Providers'
import './globals.css'

const sans = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Ghép Gan: theo dõi người bệnh gan và ghép gan',
  description: 'Theo dõi triệu chứng, hồ sơ bệnh án, xét nghiệm và quy trình ghép gan cho trẻ em và người lớn.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={sans.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
