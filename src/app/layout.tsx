import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AGRIBOT | Smart Irrigation Rover", template: "%s | AGRIBOT" },
  description: "Explore AGRIBOT's smart irrigation field simulation, autonomous rover route, soil-moisture monitoring and automated water control.",
  applicationName: "AGRIBOT",
  keywords: ["AGRIBOT", "smart irrigation", "agriculture", "field rover", "soil moisture", "precision farming"],
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon.svg" },
  openGraph: {
    title: "AGRIBOT | Smart Irrigation Rover",
    description: "Autonomous rover and precision irrigation field simulation.",
    siteName: "AGRIBOT",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "AGRIBOT | Smart Irrigation Rover",
    description: "Autonomous rover and precision irrigation field simulation.",
  },
  themeColor: "#285b3a",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
