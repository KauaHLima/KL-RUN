import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google';
import messages from '@/messages/pt-BR.json';
import { AppSplash } from '@/components/brand/app-splash';
import { QueryProvider } from '@/components/query-provider';
import { PwaRegister } from '@/components/pwa-register';
import { ThemeBootstrap } from '@/components/theme-toggle';
import './globals.css';

const headingFont = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-heading',
  display: 'swap',
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  title: messages.brand.name,
  description: messages.brand.tagline,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#101820',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${headingFont.variable} ${bodyFont.variable}`}
    >
      <body>
        <QueryProvider>
          <ThemeBootstrap />
          <AppSplash />
          {children}
          <PwaRegister />
        </QueryProvider>
      </body>
    </html>
  );
}
