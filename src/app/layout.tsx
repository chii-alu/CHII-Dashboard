import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ActivityTracker from "@/components/activity-tracker";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CHII Platform",
  description:
    "Centre for Health Innovation & Impact — ALU's integrated programme management and impact intelligence platform.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                document.documentElement.setAttribute('data-theme', 'light');
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className={inter.className}>
        {children}
        <ActivityTracker />
      </body>
    </html>
  );
}
