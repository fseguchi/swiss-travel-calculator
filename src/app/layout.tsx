import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Swiss Travel Calculator — Make every Swiss journey count",
  description:
    "Plan your Swiss itinerary and compare public transport options to find the best-value way to travel.",
  applicationName: "Swiss Travel Calculator"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}