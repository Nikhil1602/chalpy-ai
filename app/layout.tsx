import type { Metadata } from "next";
import { Providers } from "./providers";
import { Poppins } from "next/font/google";
import "./globals.css";
import { themeInitScript } from "@/lib/theme";

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700']
});

export const metadata: Metadata = {
  title: "Chalpy AI - AI Chatbots Trained on Your Data",
  description: "Build branded AI chatbots using your own data and AI models. Customize design, upload knowledge, and deploy anywhere in minutes.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {

  return (
    // "dark" is the default; the inline script swaps it for a saved preference before paint.
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={poppins.className}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );

}
