import type { Decorator } from "@storybook/nextjs-vite";

// The same frame the case study layout draws: the `<main>` with the seams, around the article the cms renders.
export const caseStudyFrame: Decorator = (Story) => (
  <main className="seam case-study">
    <article>
      <Story />
    </article>
  </main>
);
