import type { Metadata } from 'next';
import './globals.css';
import { SmoothScrollProvider } from '@/components/providers/smooth-scroll-provider';

export const metadata: Metadata = {
  title: 'Vera',
  description:
    'Serverless multi-tenant website & API uptime monitor with sub-minute edge probing, zero false-positive alerting, and anti-SSRF protection.',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/site.webmanifest',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <body
        className="antialiased bg-[#09090b] text-zinc-100 min-h-screen relative selection:bg-orange-500/30 selection:text-orange-300 font-sans"
      >
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </body>
    </html>
  );
}
