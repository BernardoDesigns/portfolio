import type { MetadataRoute } from "next";
import { addressOf } from "@/lib/content/seo";

/**
 * /robots.txt: everything may be read but the API, and the sitemap is named. It names no page that is hidden, locked
 * or the editor's: a line here would tell everyone the address it is meant to keep quiet. Those pages say noindex
 * themselves. The proxy leaves .txt alone, so this answers while the whole site is locked too.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: addressOf("/sitemap.xml") };
}
