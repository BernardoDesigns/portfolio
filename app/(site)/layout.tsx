import { Grain } from "@/components/Grain";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Grain />
      {children}
    </>
  );
}
