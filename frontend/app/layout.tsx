import type { Metadata } from 'next';
import './globals.css';
import './question-choices.css';
import './auth-flow.css';

const logoPath = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/pt-rapid-plast-indonesia.png`;

export const metadata: Metadata = {
  title: 'EPA · PT Rapid Plast Indonesia',
  description: 'Employee Performance Assessment PT Rapid Plast Indonesia.',
  icons: { icon: logoPath, shortcut: logoPath, apple: logoPath },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
