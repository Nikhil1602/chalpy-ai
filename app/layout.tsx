import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/lib/site";
import { Providers } from "./providers";
import { Poppins } from "next/font/google";
import "./globals.css";
import { themeInitScript } from "@/lib/theme";

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700']
});

const description = "Build branded AI chatbots trained on your own documents and powered by the AI model you choose. Customize the design and embed it on any website in minutes.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Chalpy AI - AI Chatbots Trained on Your Data",
    template: "%s · Chalpy AI",
  },
  description,
  applicationName: "Chalpy AI",
  keywords: ["AI chatbot", "chatbot builder", "RAG", "knowledge base chatbot", "website chat widget", "Groq", "OpenAI", "Claude", "Gemini"],
  openGraph: {
    type: "website",
    siteName: "Chalpy AI",
    title: "Chalpy AI - AI Chatbots Trained on Your Data",
    description,
    url: "/",
    images: [{ url: "/thumbnail.png", width: 1650, height: 901, alt: "Chalpy AI chatbot builder" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chalpy AI - AI Chatbots Trained on Your Data",
    description,
    images: ["/thumbnail.png"],
  },
  icons: { icon: "/favicon.ico", apple: "/logo.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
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
