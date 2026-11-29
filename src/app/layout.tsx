import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource-variable/noto-serif-devanagari/wght.css';
import '@fontsource-variable/noto-sans-devanagari/wght.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import './globals.css';
import './identity-theme.css';
import './civic.css';
import './cms.css';
import './builder.css';
export const metadata: Metadata = {
  other: { 'page-type': 'service', 'site-kind': 'other' },
  title: { default: 'प्रमेश्वर प्रसाद साह', template: '%s | Prameshwar Prasad Sah' },
  description: 'Prameshwar Prasad Sah — personal profile and official information.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#FFFFFF' };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await headers()).get('x-site-locale') || 'ne';
  return (
    <html lang={locale} data-type="service" data-motion>
      <body>{children}</body>
    </html>
  );
}
