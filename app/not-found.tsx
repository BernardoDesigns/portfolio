import type { Metadata } from "next";
import { NotFoundPage } from "@/components/oopsie/NotFoundPage";

export const metadata: Metadata = { title: "Not found" };

/** Every address the site doesn't have. Next answers it with a 404 and keeps it out of search. */
export default function NotFound() {
  return <NotFoundPage />;
}
