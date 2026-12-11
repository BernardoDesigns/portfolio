import localFont from "next/font/local";

// Committed Latin-subset woff2 files. Archivo and JetBrains Mono ship as variable
// files, declared for just the weights the direction allows. Archivo's italic is in
// ./italic.ts, which only the case study layout imports.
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

export const jetbrains = localFont({
  src: "./JetBrainsMono-Latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-jetbrains",
});

export const fontVariables = `${anton.variable} ${archivo.variable} ${jetbrains.variable}`;
