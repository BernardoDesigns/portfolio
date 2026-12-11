import localFont from "next/font/local";

// Archivo Italic is in its own module, away from index.ts, which the root layout imports.
// Next preloads a font on the routes whose layout or page imports it, so only the case study
// layout imports this: case studies preload the file, and home and /work never fetch it.
export const archivoItalic = localFont({
  src: "./Archivo-Italic-Latin.woff2",
  weight: "400 600",
  style: "italic",
  variable: "--font-archivo-italic",
});
