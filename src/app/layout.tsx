import type { Metadata } from "next";
import Script from "next/script";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CloudWise — ABES Cloud Service-Model & Cost Advisor",
  description:
    "Cloud architecture advisor, 30-day ABES Cloud cost comparator, and 24-hour elasticity simulator for startups.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" suppressHydrationWarning />
      </head>
      <body>
        <Script id="cloudwise-theme-init" strategy="beforeInteractive">
          {`try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){document.documentElement.setAttribute("data-theme",s);var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content",s);}}catch(e){}`}
        </Script>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" className="page-shell">
          {children}
        </main>
      </body>
    </html>
  );
}
