import type { Metadata, Viewport } from 'next';
import './globals.css';
import { NomadProvider } from '@/context/NomadContext';
import { ThemeProvider } from '@/context/ThemeContext';

export const metadata: Metadata = {
  title: 'NOMAD — Your Personal Travel Universe',
  description:
    'Your world. Your journeys. Your story. Transform your travel history into an interactive 3D Earth globe, deep insights, achievements, and shareable Travel Wrapped.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#fff8ec',
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" data-theme="light" suppressHydrationWarning>
      <body className="antialiased cosmic-grid-bg selection:bg-teal-400/25">
        <ThemeProvider>
          <NomadProvider>{children}</NomadProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
