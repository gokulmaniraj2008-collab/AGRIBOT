import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AGRIBOT — 3D Field",
  description: "Interactive 3D model of a four-row agricultural field.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
