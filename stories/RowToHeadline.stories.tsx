import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { addTransitionType, startTransition, useEffect, useState } from "react";
import { expect, waitFor } from "storybook/test";
import { flushSync } from "react-dom";
import { CASE_OPEN } from "@/components/case-transition";
import { IndexList, type IndexEntry } from "@/components/IndexRow";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { renderRichText } from "@/lib/puck/rich-text";
import { headerMetrics, manyRows, sampleHeader } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { loadAllImages } from "./measure";

const { client, role, summary, cover } = sampleHeader;

// The real list and the real header, one same-page transition apart: a click on a row starts a transition with the type
// `case-open` and swaps the list for that study's header, as the navigation does on the site: the list drains, the headline
// slides in from 48px left and the rest of the header fades in after it. Replay runs the move again for the same row.
function RowToHeadline({ rows }: { rows: IndexEntry[] }) {
  const [open, setOpen] = useState<IndexEntry | null>(null);
  // On the document, so no host element wraps the list: React exits a boundary only when none does.
  useEffect(() => {
    const openRow = (event: Event) => {
      const link = (event.target as Element).closest("a");
      const row = rows.find((entry) => entry.href === link?.getAttribute("href"));
      if (!row) return;
      event.preventDefault();
      startTransition(() => {
        addTransitionType(CASE_OPEN);
        setOpen(row);
      });
    };
    document.addEventListener("click", openRow, true);
    return () => document.removeEventListener("click", openRow, true);
  }, [rows]);
  if (open) {
    const replay = () => {
      flushSync(() => setOpen(null));
      startTransition(() => {
        addTransitionType(CASE_OPEN);
        setOpen(open);
      });
    };
    return (
      <>
        <CaseStudyHeader title={open.title} client={client} role={role} year={sampleHeader.year} summary={renderRichText(summary)} cover={cover} metrics={headerMetrics} />
        <button type="button" onClick={replay}>
          Replay
        </button>
      </>
    );
  }
  return <IndexList rows={rows} />;
}

const meta = {
  title: "Motion/RowToHeadline",
  component: RowToHeadline,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { rows: manyRows.slice(1, 4) },
} satisfies Meta<typeof RowToHeadline>;

export default meta;
type Story = StoryObj<typeof meta>;

// The list at rest. The harness clicks the second row and films the move.
export const Default: Story = {};

// A click on the second row shows the header for that study, with its headline.
export const OpensSecondRow: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.click(canvasElement.querySelectorAll<HTMLElement>(".index-row")[1]);
    await waitFor(() => expect(canvasElement.querySelector(".case-header h1")).toHaveTextContent(manyRows[2].title));
    await loadAllImages(canvasElement);
    expect(canvasElement.querySelector(".index-list")).toBeNull();
  },
};
