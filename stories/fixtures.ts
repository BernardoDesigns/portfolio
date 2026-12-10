import type { IndexEntry } from "@/components/IndexRow";
import { siteConfig, type SocialEntry } from "@/app/(site)/site-config";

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

export const socialCounts: Record<"zero" | "one" | "three" | "four", SocialEntry[]> = {
  zero: [],
  one: siteConfig.social.slice(0, 1),
  three: siteConfig.social,
  four: [...siteConfig.social, xEntry],
};
