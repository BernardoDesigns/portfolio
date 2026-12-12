import type { Decorator } from "@storybook/nextjs-vite";
import { archivoItalic } from "../app/fonts/italic";
import { Seams } from "../components/Seams";

// The same frame the public page draws: the site layout's seams, then the case study layout's `<main>` with Archivo Italic,
// around the article the cms renders.
export const caseStudyFrame: Decorator = (Story) => (
  <>
    <Seams />
    <main className={`case-study ${archivoItalic.variable}`}>
      <article>
        <Story />
      </article>
    </main>
  </>
);
