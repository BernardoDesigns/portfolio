import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isSafeUrl, parseCaseStudy, type ValidationMode } from "../schema";
import { leavesSite } from "../urls";

const SAMPLES_DIR = path.resolve(__dirname, "../../../content/case-studies");
const sample = (name: string) => JSON.parse(fs.readFileSync(path.join(SAMPLES_DIR, `${name}.json`), "utf8"));

/** parseCaseStudy's error message, or "" when it parses. */
function problems(raw: unknown, mode: ValidationMode): string {
  try {
    parseCaseStudy(raw, { mode, source: "test.json" });
    return "";
  } catch (error) {
    return (error as Error).message;
  }
}

type Doc = ReturnType<typeof sample>;

/** Every URL field in the content model: where it lives, how to set it, a good value, and the message prefix that names it. */
const FIELDS: { field: string; file: string; good: string; set: (doc: Doc, url: string) => void; names: string }[] = [
  {
    field: "rich text link href",
    file: "sample-clinic-scheduling",
    good: "https://example.com/case",
    set: (doc, url) => {
      doc.content[1].props.doc.content[0].content[1].marks = [{ type: "link", attrs: { href: url, target: null } }];
    },
    names: "test.json content[1] RichText rt-problem: doc.content[0].content[1].marks[0].attrs.href must be",
  },
  {
    field: "rich text mailto link",
    file: "sample-clinic-scheduling",
    good: "mailto:hello@example.com",
    set: (doc, url) => {
      doc.root.props.summary.content[0].content[0].marks = [{ type: "link", attrs: { href: url } }];
    },
    names: "test.json root.props.summary.content[0].content[0].marks[0].attrs.href must be",
  },
  {
    field: "Video vimeoUrl",
    file: "sample-field-notes",
    good: "https://player.vimeo.com/video/201476928",
    set: (doc, url) => {
      doc.content[1].props.vimeoUrl = url;
    },
    names: "test.json content[1] Video vid-demo: vimeoUrl must be",
  },
  {
    field: "Video poster src",
    file: "sample-field-notes",
    good: "https://cdn.example.com/poster.png",
    set: (doc, url) => {
      doc.content[1].props.poster.src = url;
    },
    names: "test.json content[1] Video vid-demo: poster.src must be",
  },
  {
    field: "Image src",
    file: "sample-clinic-scheduling",
    good: "https://cdn.example.com/detail.png",
    set: (doc, url) => {
      doc.content[2].props.image.src = url;
    },
    names: "test.json content[2] Image img-detail: image.src must be",
  },
];

const BAD = {
  "javascript:": "javascript:alert(document.cookie)",
  "data:": "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
  "a bare string": "example.com/page",
};

const MODES: ValidationMode[] = ["draft", "publish"];

describe.each(MODES)("URL fields in %s mode", (mode) => {
  describe.each(FIELDS)("$field", ({ file, good, set, names }) => {
    it("accepts a good URL", () => {
      const doc = sample(file);
      set(doc, good);
      expect(problems(doc, mode)).toBe("");
    });

    it.each(Object.entries(BAD))("rejects %s and names the field", (_, url) => {
      const doc = sample(file);
      set(doc, url);
      const lines = problems(doc, mode).split("\n");
      expect(lines).toHaveLength(1);
      expect(lines[0].startsWith(names)).toBe(true);
    });
  });
});

describe("the shared URL rule", () => {
  it("allows only http, https and mailto", () => {
    for (const url of ["http://example.com", "https://example.com/a?b=c", "mailto:hi@example.com"]) {
      expect(isSafeUrl(url), url).toBe(true);
    }
    for (const url of ["ftp://example.com", "vbscript:msgbox(1)", "file:///etc/passwd", "/samples/x.png", ""]) {
      expect(isSafeUrl(url), url).toBe(false);
    }
  });

  it("reads schemes the way a browser does", () => {
    for (const url of ["JavaScript:alert(1)", " javascript:alert(1)", "java\tscript:alert(1)", "java\nscript:alert(1)"]) {
      expect(isSafeUrl(url), JSON.stringify(url)).toBe(false);
    }
  });

  it("keeps relative site paths for media, but not other hosts dressed as paths", () => {
    const ok = sample("sample-clinic-scheduling");
    ok.content[2].props.image.src = "/samples/x.png";
    expect(problems(ok, "publish")).toBe("");

    for (const src of ["//evil.example/x.png", "/\\evil.example/x.png", "/\t/evil.example/x.png", "/\n/evil.example/x.png", "http://example.com/x.png"]) {
      const doc = sample("sample-clinic-scheduling");
      doc.content[2].props.image.src = src;
      expect(problems(doc, "publish"), src).toMatch(/image\.src must be an https URL or a site path/);
    }
  });

  it("still requires a Vimeo host for vimeoUrl", () => {
    const doc = sample("sample-field-notes");
    doc.content[1].props.vimeoUrl = "mailto:201476928@vimeo.com";
    expect(problems(doc, "publish")).toBe("test.json content[1] Video vid-demo: vimeoUrl must be a vimeo.com link");
  });
});

describe("leavesSite", () => {
  it("is true for another site's http and https addresses", () => {
    for (const href of ["https://github.com/BernardoDesigns", "http://example.com", "HTTPS://Example.com/a", "https://bernardodesigns.com.example.com/"]) expect(leavesSite(href), href).toBe(true);
  });

  it("is false for this site, a path, an anchor, mailto and anything that isn't an address", () => {
    for (const href of ["https://bernardodesigns.com/work/atelier", "https://www.bernardodesigns.com", "https://BernardoDesigns.com/", "/work/atelier", "#top", "mailto:someone@example.com", "", "example.com", undefined, null, 4])
      expect(leavesSite(href), String(href)).toBe(false);
  });
});
