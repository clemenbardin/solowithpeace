import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from '../context/AuthContext';

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SoloWithPeace",
  description:
    "Voyagez en solo et rencontrez, les mêmes jours, des voyageurs et des habitants qui partagent vos centres d’intérêt.",
  icons: {
    icon: "/favicon.png",
  },
};

export const viewport: Viewport = { themeColor: "#1f4e79", viewportFit: "cover" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${inter.variable} antialiased`}
    >
      <body className="font-sans">
          <AuthProvider>
            {children}
          </AuthProvider>
        </body>
    </html>
  );
}
