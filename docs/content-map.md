# Content map

The pages that launch, the copy on each, and who writes it. Bernardo writes every piece unless a row says otherwise.

Pages at launch: home, `/work`, `/work/[slug]` and `/contact`. There's no about page at launch.

## Where copy lives

- **Case study JSON**, `content/case-studies/<slug>.json`. Edited in `/edit`, validated by `lib/content/schema.ts`, published by commit.
- **Page code.** Copy that has no editor yet lives in the page files under `app/(site)/`, which the site lane owns. Bernardo writes it, and the site lane puts it in. It can move to its own JSON collection later (see the build plan's "More collections").

## Pages

| Page | Copy | Who writes it | Lives in |
| --- | --- | --- | --- |
| Home | Intro line and positioning | Bernardo | Page code |
| Home | Featured work: titles, summaries, covers | Bernardo | Case study JSON (title, summary, cover) |
| Home | Page title and description for search and sharing | Bernardo | Page code |
| `/work` | Heading and intro | Bernardo | Page code |
| `/work` | One entry per case study, in `order`, hidden ones left out | Bernardo | Case study JSON (title, client, role, year, tags, cover) |
| `/work/[slug]` | Everything on the page: header fields and every block | Bernardo | Case study JSON |
| `/work/[slug]` | Search and share title and description | Bernardo | Case study JSON `seo`, falling back to title and summary when empty |
| `/contact` | Heading, short note, contact links | Bernardo | Page code |
| All pages | Navigation labels and footer | Bernardo | Page code |
| All pages | System copy: 404, draft preview banner, image alt fallbacks | Site lane drafts, Bernardo approves | Page code |
| `/edit` | Editor chrome: status pill, publish bar, validation messages | Site lane drafts, Bernardo approves (validation messages come from `lib/content`) | Editor code |

## Rules that travel with the copy

- Rich text is Tiptap JSON, never HTML.
- Every image needs alt text before it can publish. Drafts may leave it empty.
- Media is a URL. Nothing is embedded in the JSON.
