import type { Metadata } from "next";
import { ConstructionPage } from "@/components/oopsie/ConstructionPage";

export const metadata: Metadata = { title: "Under construction", robots: { index: false, follow: false } };

/** The page the whole-site lock shows in place of every other. Nothing links here. */
export default function UnderConstruction() {
  return <ConstructionPage />;
}
