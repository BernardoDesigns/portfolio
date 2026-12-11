import localFont from "next/font/local";

// Committed Latin-subset woff2 files. Archivo and JetBrains Mono ship as variable
// files, declared for just the weights the direction allows. Only Archivo has an italic.
export const anton = localFont({
  src: "./Anton-Latin.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-anton",
});

export const archivo = localFont({
  src: "./Archivo-Latin.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-archivo",
});

// Its own family, so it is fetched only where an `em` is on the page and never preloaded.
export const archivoItalic = localFont({
  src: "./Archivo-Italic-Latin.woff2",
  weight: "400 600",
  style: "italic",
  variable: "--font-archivo-italic",
  preload: false,
});

export const jetbrains = localFont({
  src: "./JetBrainsMono-Latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-jetbrains",
});

export const fontVariables = `${anton.variable} ${archivo.variable} ${archivoItalic.variable} ${jetbrains.variable}`;
