import type { Config } from "@puckeditor/core";
import { Render } from "@puckeditor/core/rsc";
import { createElement } from "react";
import type { CaseStudy } from "../content/schema";
import { HeaderAnchor } from "../../components/case/HeaderAnchor";
import { headlineFit } from "../../components/headline-fit";
import { puckConfig, studyArticle } from "./config";

/** The only file that talks to Puck. The content JSON stays ours: this maps it to Puck's data shape at the edge. */
export type { Config };

export function renderCaseStudy(study: CaseStudy) {
  const { root, content, zones } = study;
  // The header anchor is drawn from the study's address, which the root's props don't hold.
  const anchor = createElement(HeaderAnchor, { slug: study.slug, fit: headlineFit(study.root.props.title) });
  const config = { ...puckConfig, root: { ...puckConfig.root, render: (props: Parameters<typeof studyArticle>[0]) => studyArticle(props, { anchor }) } } as typeof puckConfig;
  return createElement(Render, { config, data: { root, content, zones } });
}
