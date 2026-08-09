import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://brian-online.vercel.app"),
  title: {
    default: "Brian Online",
    template: "%s — Brian Online",
  },
  description: "New! Your very own Brian on the internet.",
  openGraph: {
    title: "Brian Online",
    description: "New! Your very own Brian on the internet.",
    images: [{ url: "/share.png", width: 1716, height: 1150 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Brian Online",
    description: "New! Your very own Brian on the internet.",
    images: ["/share.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={mono.variable}>{children}</body>
    </html>
  );
}
