import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Brian Online",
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
