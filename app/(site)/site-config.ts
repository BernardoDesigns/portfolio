export type SocialEntry = {
  network: "github" | "linkedin" | "flickr" | "x" | "email";
  label: string;
  href: string;
};

// The one place a URL or an address lives. X has a glyph but no entry here. The camera goes to the
// photography page on this site, which draws the photostream (the stream's own address is in lib/flickr/photos.ts).
/** What a visitor keeps while the whole site is locked: the camera and the envelope (Bernardo, Dec 28, 2026). */
export const closedSocial = (entries: SocialEntry[]) => entries.filter((entry) => entry.network === "flickr" || entry.network === "email");

export const siteConfig: { social: SocialEntry[] } = {
  social: [
    { network: "github", label: "GitHub", href: "https://github.com/BernardoDesigns" },
    { network: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/bernardodesigns/" },
    { network: "flickr", label: "Photography", href: "/photography" },
    { network: "email", label: "Contact", href: "mailto:hello@bernardodesigns.com" },
  ],
};
