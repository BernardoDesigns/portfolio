import type { Metadata } from "next";
import { NotFoundPage } from "@/components/oopsie/NotFoundPage";

/**
 * Whole as it is: a page under app/(site) that turns out not to be there (a page past the photography roll's end) is
 * answered with this one inside the site layout, whose template would otherwise end the title in his name.
 */
export const metadata: Metadata = { title: { absolute: "Not found" } };

/** Every address the site doesn't have. Next answers it with a 404 and keeps it out of search. */
export default function NotFound() {
  return <NotFoundPage />;
}
