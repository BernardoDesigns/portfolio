import type { ComponentProps } from "react";
import type { Divider } from "@/components/blocks/Divider";
import type { Embed } from "@/components/blocks/Embed";
import type { Spacer } from "@/components/blocks/Spacer";
import type { IndexEntry } from "@/components/IndexRow";
import { siteConfig, type SocialEntry } from "@/app/(site)/site-config";
import sampleJson from "@/content/case-studies/sample-clinic-scheduling.json";
import notesJson from "@/content/case-studies/sample-field-notes.json";
import { parseCaseStudy, type BlockProps, type BlockType } from "@/lib/content/schema";
import type { RichTextDoc } from "@/lib/puck/rich-text";

// Story-only values. The shape (title string, year number) follows
// content/case-studies/; the titles are stand-ins until the C10 import.
export const longestTitle: IndexEntry = {
  title: "Redesigning the end-to-end onboarding experience for enterprise clinics",
  year: 2025,
  href: "/work/longest",
};

export const shortestTitle: IndexEntry = { title: "Atlas", year: 2024, href: "/work/atlas" };

export const manyRows: IndexEntry[] = [
  longestTitle,
  shortestTitle,
  { title: "Field notes for researchers", year: 2024, href: "/work/field-notes" },
  { title: "Clinic scheduling", year: 2023, href: "/work/clinic-scheduling" },
  { title: "Design system audit", year: 2023, href: "/work/design-system-audit" },
  { title: "Checkout in three steps", year: 2022, href: "/work/checkout" },
  { title: "Handoff without meetings", year: 2022, href: "/work/handoff" },
  { title: "Archive", year: 2021, href: "/work/archive" },
];

// X is drawn but not in the site config, so it shows through a fixture entry.
const xEntry: SocialEntry = { network: "x", label: "X", href: "https://x.com/example" };

export const socialCounts: Record<"zero" | "one" | "config" | "many", SocialEntry[]> = {
  zero: [],
  one: siteConfig.social.slice(0, 1),
  config: siteConfig.social,
  many: [...siteConfig.social, xEntry],
};

// Case study blocks. The base values are the sample case study, parsed with the
// publish schema so the shape is the cms's own.
const sample = parseCaseStudy(sampleJson, { mode: "publish", source: "sample-clinic-scheduling.json" });
const sampleBlock = <T extends BlockType>(type: T) => sample.content.find((b) => b.type === type)!.props as BlockProps<T>;

// The media blocks come from the field notes sample, which stands in as a placeholder on the owner's word.
const notes = parseCaseStudy(notesJson, { mode: "publish", source: "sample-field-notes.json" });
const notesBlock = <T extends BlockType>(type: T) => notes.content.find((b) => b.type === type)!.props as BlockProps<T>;

export const sampleVideo = notesBlock("Video");
/** The same video as a loop. */
export const loopVideo: BlockProps<"Video"> = { ...sampleVideo, mode: "loop" };
export const sampleBeforeAfter = notesBlock("BeforeAfter");

/** A different shape for the after image (16 by 9 against the before's 3 by 2), from an existing sample file. */
export const mismatchedAfter: BlockProps<"BeforeAfter">["after"] = {
  src: "/samples/clinic-detail.png",
  alt: "Placeholder detail screen standing in for an after image of another shape",
  width: 1600,
  height: 900,
};

/** The file field's data, from the SPEC: the longest name is the one a Figma export gives (82 characters), the error is the upload's own. */
export const fileField = {
  short: "hero.png",
  longest: "Casetext CARA – research results, desktop, light mode, final v3 (2560×1600)@2x.png",
  uploading: "Uploading…",
  uploaded: "Uploaded, 2560 × 1600.",
  error: "Couldn't upload: That file is too big for the server to take. Try a smaller export.",
  accept: "image/jpeg,image/png,image/webp,image/avif",
};

/** A marked stand-in pair of about 30 characters each, on the owner's say-so, until the C10 import brings real labels. */
export const stressLabels = { before: "Before the redesign, March 2023", after: "After the redesign, June 2023" };

export const sampleHeader = sample.root.props;
export const sampleSectionHeading = sampleBlock("SectionHeading");
export const sampleImage = sampleBlock("Image");
export const sampleDivider: ComponentProps<typeof Divider> = { space: 48 };
export const sampleSpacer: ComponentProps<typeof Spacer> = { height: 48 };
/** Figma's own public example prototype, from its embed docs, at the address the cms builds from a pasted link. */
export const sampleEmbed: ComponentProps<typeof Embed> = {
  src: "https://embed.figma.com/proto/nrPSsILSYjesyc5UHjYYa4?node-id=5-3&starting-point-node-id=5%3A3&embed-host=bernardodesigns&scaling=contain&content-scaling=fixed&footer=false&viewport-controls=false&hotspot-hints=false",
  title: "Bakery ordering prototype",
  aspect: 16 / 9,
  caption: "Tap through the order, from the shop to checkout.",
};

/** An upload, so the page draws it as a picture with its smaller files beside it, as it does every poster picked in Settings. */
export const uploadedPoster = { src: "/media/casetext-ai-research/ebb809fdcb4b7d2f6615d476.webp", alt: "", width: 1910, height: 780 };

/** A published Figma Make site behind a poster. The address is made up, so no story ever loads someone else's site. */
export const sampleMake: ComponentProps<typeof Embed> = {
  src: "https://three-random-words.figma.site/",
  title: "Scheduling concept",
  aspect: 16 / 9,
  caption: "A working concept, made in Figma Make.",
  card: "run",
  poster: uploadedPoster,
};

// Stand-in stress values, on the owner's say-so, until the C10 import brings real ones.
// Lengths: title 71, caption 140, quote 282 with 3 typed line breaks, role 43, label 60.
export const stress = {
  title: longestTitle.title,
  caption: "The booking screen after the redesign, with the week view open and two overlapping appointments flagged for the front desk to resolve today.",
  quote:
    "We used to run the whole week from three calendars and a paper list.\nNobody trusted any of them, so everyone double-checked by phone.\nThe first morning with the new screen, the phone stopped ringing before nine.\nI keep waiting for it to break, and it just does not. Not once so far.",
  role: "Director of Product Design, Regional Health",
  longValue: "12,400+",
  label: "Average minutes saved for each front desk shift in the pilot",
  // The longest image alt in content/ (case-studies/smart-contracts.json), word for word: 447 characters.
  alt: "Table comparing Casetext's CARA with Cicero. The machine: ML and data science rank and surface cases, versus an LLM that reads the contract and drafts language. Where it lives: a research platform of its own, versus inside Microsoft Word. What the lawyer brings: a brief, memo or rough draft, versus a contract plus a playbook. How we earned trust: sources and expert commentary beside the case, versus every redline waiting for attorney approval.",
};

// The headline-fit titles: two that fit at full size (index titles), the one that broke today (an index title) and the ticket's
// 20-letter word (Internationalization), set alone.
export const fitTitles = { short: shortestTitle.title, clinic: "Clinic scheduling", long: "Field notes for researchers", word: "Internationalization" };

// The drop strip's label is the columns line the cms writes, `Columns ${start} to ${start + span - 1}`, with no "of 12". The
// longest is "Columns 11 to 12", which a 2-column strip at the right edge says.
export const stripLabels = { beside: "Columns 7 to 12", ownRow: "Columns 4 to 9", longest: "Columns 11 to 12" };

/** The header's metrics: Casetext's real three, from artboard 26. The first label is 53 characters, the second 60 (the longest in the set; stress.label is also 60). */
export const headerMetrics = [
  { value: "3.18x", label: "More efficient research, a 213% productivity increase" },
  { value: "90K+", label: "New users, as trust in the platform grew across the industry" },
  { value: "$650M", label: "Acquisition by Thomson Reuters in 2023" },
];

/** The eight block types of the schema (lib/content/schema.ts), named as the picker lists them. */
export const blockTypes = ["Section heading", "Text", "Image", "Video", "Before / after", "Figma embed", "Divider", "Spacer"];

/** An empty rich text doc: renders nothing, so no gap. */
export const emptyDoc: RichTextDoc = { type: "doc", content: [] };

const text = (value: string, marks?: { type: string; attrs?: { href: string } }[]) => ({ type: "text" as const, text: value, marks });
const para = (...content: ReturnType<typeof text>[]) => ({ type: "paragraph" as const, content });
const item = (value: string) => ({ type: "listItem" as const, content: [para(text(value))] });
const heading = (level: 2 | 3 | 4, value: string) => ({ type: "heading" as const, attrs: { level }, content: [text(value)] });

// The sample's own paragraph, repeated, so a line has room to run past 80 characters.
const samplePara = "Sample copy. Staff juggled three calendars and a paper list, so double bookings were part of every week.";
const longParagraph = Array.from({ length: 5 }, () => samplePara).join(" ");

/** Every node and mark the rich text schema allows, in one doc. */
/** A header summary of several nodes: two paragraphs and a list. */
export const multiSummary: RichTextDoc = {
  type: "doc",
  content: [
    para(text("Placeholder case study. It exists so every launch block has real data to render and test against.")),
    para(text("A second paragraph, so the summary has more than one node to space.")),
    { type: "bulletList", content: [item("A first point"), item("A second point")] },
  ],
};

export const fullDoc: RichTextDoc = {
  type: "doc",
  content: [
    para(text(longParagraph)),
    para(
      text("Marks: "),
      text("strong", [{ type: "bold" }]),
      text(", "),
      text("a title in italic", [{ type: "italic" }]),
      text(", "),
      text("both at once", [{ type: "italic" }, { type: "bold" }]),
      text(", "),
      text("code", [{ type: "code" }]),
      text(" and a "),
      text("link", [{ type: "link", attrs: { href: "https://example.com/" } }]),
      text("."),
    ),
    heading(2, "A section title in text"),
    heading(3, "A smaller heading"),
    heading(4, "A label heading"),
    { type: "bulletList", content: [item("Nobody trusted the shared calendar"), item("Rescheduling took four phone calls")] },
    { type: "orderedList", content: [item("Find the slot"), item("Confirm by message"), item("Close the loop")] },
    { type: "blockquote", content: [para(text("Placeholder pull quote inside rich text, with "), text("a title", [{ type: "italic" }]), text("."))] },
  ],
};
