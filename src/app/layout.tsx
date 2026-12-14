import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Sweepless — Minenwelt",
  description: "Ein erster sicherer Schritt in deine endlose Minenwelt.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" data-theme="dark">
      <body>{children}</body>
    </html>
  );
}
