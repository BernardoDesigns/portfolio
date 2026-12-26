import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { EditShortcut } from "@/lib/shortcut/edit-shortcut";
import { fontVariables } from "./fonts";
import { themeScript } from "./theme-script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Portfolio, in progress.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <EditShortcut />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
