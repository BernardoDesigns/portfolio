import { useLayoutEffect, useRef, useState } from "react";
import { PointerMenu, type Box, type PointerMenuProps } from "@/components/editor/PointerMenu";

// A selected block 120px down the page and the pointer menu hung under it, as the cms window wires it: it measures the block in
// the top window and sends its box again when the window changes size. Everything else the menu takes comes through as given.
export function Selected(props: Omit<PointerMenuProps, "anchor">) {
  const block = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<Box | null>(null);
  useLayoutEffect(() => {
    const read = () => {
      const { top, left, width, height } = block.current!.getBoundingClientRect();
      setAnchor({ top, left, width, height });
    };
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return (
    <>
      <div ref={block} className="editor-block" style={{ margin: "120px 16px 0", height: 80 }} />
      <PointerMenu anchor={anchor} {...props} />
    </>
  );
}
