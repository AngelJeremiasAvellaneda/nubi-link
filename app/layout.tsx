import type { Metadata } from "next";
import logoNubi from "./Assets/LogoNubi.png";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nubi.link — tus enlaces, con un toque de magia",
  description: "Diseña códigos QR personalizables, comparte tus enlaces y conoce sus escaneos.",
  icons: {
    icon: logoNubi.src,
    apple: logoNubi.src,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
