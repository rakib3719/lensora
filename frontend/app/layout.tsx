import type { Metadata } from 'next';
import { Instrument_Serif, Inter, JetBrains_Mono, Manrope } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { QueryProvider } from '@/components/query-provider';
import { Toaster } from 'sonner';
import { constructMetadata } from '@/lib/metadata';

const interSans = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

const manropeHeading = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-mono-code',
  subsets: ['latin'],
});

const instrumentSerif = Instrument_Serif({
  variable: '--font-serif-display',
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
});

export const metadata: Metadata = constructMetadata({
  title: 'Lensora | Hourly Creative Studio Rentals in Dhaka',
  description:
    'Discover and book verified photo, podcast, video, and music recording studios across Dhaka by the hour.',
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${interSans.variable} ${manropeHeading.variable} ${jetbrainsMono.variable} ${instrumentSerif.variable} h-full antialiased dark`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-[#0D0D0D] text-[#FAFAFA]">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <QueryProvider>
            {children}
            <Toaster position="top-right" richColors theme="dark" />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
