export type SocialEntry = {
  network: "github" | "linkedin" | "flickr" | "x" | "email";
  label: string;
  href: string;
};

// The one place a URL or an address lives. X has a glyph but no entry here.
export const siteConfig: { social: SocialEntry[] } = {
  social: [
    { network: "github", label: "GitHub", href: "https://github.com/BernardoDesigns" },
    { network: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/bellwetherdesigns/" },
    { network: "flickr", label: "Flickr", href: "https://www.flickr.com/photos/76783207@N05" },
    { network: "email", label: "Email", href: "mailto:hello@bellwetherdesigns.io" },
  ],
};
