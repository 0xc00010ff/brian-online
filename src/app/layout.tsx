import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Brian Online",
  description: "New! Your very own Brian on the internet.",
  openGraph: {
    title: "Brian Online",
    description: "New! Your very own Brian on the internet.",
    images: [{ url: "/face.png" }],
  },
  twitter: {
    card: "summary",
    title: "Brian Online",
    description: "New! Your very own Brian on the internet.",
    images: ["/face.png"],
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
