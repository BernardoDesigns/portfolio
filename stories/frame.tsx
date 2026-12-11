import type { Decorator } from "@storybook/nextjs-vite";
import { archivoItalic } from "../app/fonts/italic";

// The same frame the case study layout draws: the `<main>` with the seams and Archivo Italic, around the article the cms renders.
export const caseStudyFrame: Decorator = (Story) => (
  <main className={`seam case-study ${archivoItalic.variable}`}>
    <article>
      <Story />
    </article>
  </main>
);
