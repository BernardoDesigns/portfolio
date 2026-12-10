import type { Config } from "@puckeditor/core";
import { Render } from "@puckeditor/core/rsc";
import { createElement } from "react";
import type { CaseStudy } from "../content/schema";
import { puckConfig } from "./config";

/** The only file that talks to Puck. The content JSON stays ours: this maps it to Puck's data shape at the edge. */
export type { Config };

export function renderCaseStudy(study: CaseStudy) {
  const { root, content, zones } = study;
  return createElement(Render, { config: puckConfig, data: { root, content, zones } });
}
