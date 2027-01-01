import type { Metadata } from "next";
import { sheetScript } from "@/components/sheet/draft-sheet";
import { DESCRIPTION } from "@/lib/content/seo";
import { EditShortcut } from "@/lib/shortcut/edit-shortcut";
import { fontVariables } from "./fonts";
import { themeScript } from "./theme-script";
import "./globals.css";

/**
 * What a platform reads when the site's address is pasted (Bernardo, Dec 30, 2026: "Can we brand this?", then "if we
 * can standardize a preview image for all social platforms that will be best"). The picture is ./opengraph-image.jpg,
 * which Next names in every page's head with its size; tools/share-card/ draws it. One card for every page: a page
 * that sets `openGraph` or `twitter` of its own replaces all of this, picture's words included, so none does.
 */
export const metadata: Metadata = {
  // The picture's address has to be whole: a platform's reader has no page to read a path against. The same address
  // as SITE_URL (lib/content/seo), written out here because tests/site/share-card.test.ts reads this line.
  metadataBase: new URL("https://bernardodesigns.com"),
  title: "Portfolio",
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Bernardo Garcia", title: "Bernardo Garcia", description: DESCRIPTION },
  // X shows the same picture large; it takes it from the Open Graph one.
  twitter: { card: "summary_large_image" },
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
