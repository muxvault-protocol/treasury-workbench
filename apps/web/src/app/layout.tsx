import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MuxVault Treasury Workbench",
  description: "CAP-84 Architecture Dashboard and Testnet Verification Harness",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
