import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit", robots: { index: false, follow: false } };

export default function EditLayout({ children }: LayoutProps<"/edit">) {
  return children;
}
