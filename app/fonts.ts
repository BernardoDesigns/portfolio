import { Anton, Archivo, JetBrains_Mono } from "next/font/google";

// Only these files load: upright styles only, Archivo at regular width.
export const anton = Anton({
  weight: "400",
  style: "normal",
  subsets: ["latin"],
  variable: "--font-anton",
});

export const archivo = Archivo({
  weight: ["400", "600"],
  style: "normal",
  subsets: ["latin"],
  variable: "--font-archivo",
});

export const jetbrains = JetBrains_Mono({
  weight: ["400", "700"],
  style: "normal",
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const fontVariables = `${anton.variable} ${archivo.variable} ${jetbrains.variable}`;
