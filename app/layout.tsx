//Layout.tsx
import type { Metadata } from "next";
import "./globals.css";
import "bootswatch/dist/litera/bootstrap.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import { Toaster } from "react-hot-toast";
import "@/lib/clientDevice"; // reenvía al back el navegador y la IP del usuario

export const metadata: Metadata = {
  title: "Portal Gama",
  description: "Checador digital para GAMA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
