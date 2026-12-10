"use client";

import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/no-external.css";
import { useEffect, type ReactNode } from "react";
import type { CaseStudy } from "../content/schema";
import { puckConfig } from "./config";

/**
 * The fonts are next/font CSS variables set by a class on <html>. Puck copies the host's stylesheets into its iframe
 * but not that class, so without this the canvas falls back to system fonts.
 */
function FontClasses({ children, document: frame }: { children: ReactNode; document?: Document }) {
  useEffect(() => {
    frame?.documentElement.classList.add(...document.documentElement.classList);
  }, [frame]);
  return <>{children}</>;
}

/** No Publish button until C6 can save: a button that does nothing would tell a lie. */
const NoActions = () => <></>;

/**
 * Edits in memory only. Nothing is saved until C6. The iframe is off for walks, since the walker can't reach into
 * frames, and on otherwise so the page's own styles can't leak into the canvas.
 */
export function Editor({ doc, iframe }: { doc: CaseStudy; iframe: boolean }) {
  const { root, content, zones } = doc;
  return (
    <Puck
      config={puckConfig}
      data={{ root, content, zones } as Data}
      iframe={{ enabled: iframe }}
      overrides={{ iframe: FontClasses, headerActions: NoActions }}
    />
  );
}
