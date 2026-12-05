import type { Metadata, Viewport } from "next";
import "./globals.css"; // Assuming you have global styles

export const metadata: Metadata = {
  title: "Bilal Adhan — Prayer Times & Qibla Direction",
  description: "Your personal assistant for prayer times, Qibla, and Adhan.",
  
  // Link to your manifest file
  manifest: "/manifest.json",
  
  // Link to your icon for browser tabs and Apple devices
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-512.png", 
  },
  
  // Set the overall theme color for browser bars
  applicationName: "Bilal Adhan",
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // viewport-fit=cover ensures it uses the full screen on notched phones
  viewportFit: "cover", 
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full scroll-smooth">
      <body className="h-full bg-neutral-950 text-neutral-100 antialiased">
        {children}
      </body>
    </html>
  );
}