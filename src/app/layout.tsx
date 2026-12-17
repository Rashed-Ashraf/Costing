import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Smart BOM Pricer & Quotation Generator',
  description: 'Automated Catalog Ingestion, Electrical Fuzzy Matching, and Styled Excel Quotation Generator',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
