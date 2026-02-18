import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shader Site",
  description: "ASCII dither liquid metal art",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
