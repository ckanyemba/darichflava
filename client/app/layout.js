import { Bowlby_One, Figtree } from 'next/font/google';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import './globals.css';

const display = Bowlby_One({ weight: '400', subsets: ['latin'], variable: '--display' });
const body = Figtree({ subsets: ['latin'], variable: '--body' });

export const metadata = {
  title: { default: 'da rich flava | Johannesburg food truck', template: '%s | da rich flava' },
  description: 'Order food online for pickup or Johannesburg CBD delivery, find the truck, or book da rich flava for your function in Johannesburg.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en-ZA" className={`${display.variable} ${body.variable}`}>
      <body>
        <Providers>
          <Header />
          <main>{children}</main>
          <footer>
            <strong className="logo">da rich flava</strong>
            <span>Johannesburg. We cook where the functions are.</span>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
