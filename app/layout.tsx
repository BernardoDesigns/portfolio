import type { Metadata } from "next";
import { sheetScript } from "@/components/sheet/draft-sheet";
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
        {/* The draft sheet, put back before the first paint when the last page left it up (components/sheet/draft-sheet.ts). */}
        <script dangerouslySetInnerHTML={{ __html: sheetScript }} />
        <EditShortcut />
        {children}
      </body>
    </html>
  );
}
