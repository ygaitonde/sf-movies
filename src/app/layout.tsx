import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SF Indie Movie Calendar",
  description: "Independent theater showtimes for Roxie, Balboa, Vogue, 4-Star, and New People Cinema in San Francisco",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
