export type SocialEntry = {
  network: "github" | "linkedin" | "flickr" | "x" | "email";
  label: string;
  href: string;
};

// The one place a URL or an address lives. X has a glyph but no entry here. Flickr's two dots go to the
// photography page on this site, which draws the photostream (the stream's own address is in lib/flickr/photos.ts).
export const siteConfig: { social: SocialEntry[] } = {
  social: [
    { network: "github", label: "GitHub", href: "https://github.com/BernardoDesigns" },
    { network: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/bellwetherdesigns/" },
    { network: "flickr", label: "Photography", href: "/photography" },
    { network: "email", label: "Email", href: "mailto:hello@bellwetherdesigns.io" },
  ],
};
