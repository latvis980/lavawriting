# lavawriting.com

The owner's site for Lava (a calm writing app for Mac and Windows) and her blog **ADHD charisma**. Astro, static, hosted on Railway (`server.mjs` sends out the built pages; Railway finds `npm run build` and `npm run start` by itself); DNS at Namecheap. Read `README.md` first; the reasons and the plan are in the Lava repository (`~/Code/Lava`, `docs/LAVAWRITING.md` and `docs/PROMOTION.md`).

## Rules

- **Never copy text** from diamondoctopus.com/lava or the store listings. Search engines hide duplicates. Same facts, new words.
- **diamondoctopus.com/lava is Lava's official page.** "Everything about Lava" links go there; privacy and support stay there.
- **No health claims**, in posts or anywhere else: "designed with ADHD writers in mind" is the furthest it goes. Never "helps with ADHD", "treats", "proven". If a post mentions research, link the study.
- **The owner's words are hers.** When publishing a post, copy the Markdown exactly; only add the front matter (title, description, date) and suggest a title. Don't edit her text without asking.
- **Analytics: Google Tag Manager only** (`SITE.gtm` in `src/site.ts`, the same container as diamondoctopus.com), loaded on the live site, never in the preview. Add no other trackers, ads or widgets. If what's recorded changes, update `src/pages/privacy.astro`.
- **The look comes from Lava:** `src/styles/site.css` mirrors the Lava repo's `src/styles/tokens.css`. Literata for reading, Inter for everything else, gradients from the lava colors.
- **The lava** (`src/scripts/lava.ts`, ported from Lava's `src/lava/renderer.ts`) follows Lava's frame rules: slow, never behind text, a Pause button, paused for Reduce Motion, and no drawing when nothing changes or it's off screen. Keep its per-pixel loops free of closures and allocations. Only the home page has it.
- The owner isn't a professional programmer: explain plainly and give exact commands.

## Working on it

- `npm run dev` (port 4321), `npm run build`. In the Claude app, the preview is the `lavawriting` entry in `~/Code/Lava/.claude/launch.json`.
- Astro is pinned to 7.4.1 because later versions need a newer Node than the owner's Mac has (22.23.1, via nvm).
- `main` publishes to the live site. Work on a branch and merge through a pull request once the **Build** check is green. Railway publishes `main`.
- Publishing a post: copy it into `src/content/blog/<short-name>.md`, add front matter (`title`, `description` ≤ 180 characters, `date`), check it in the preview, then after the owner's yes merge it. Afterwards, submit the new address to Bing (Webmaster Tools → URL Submission) and ask the owner to press **Request indexing** for it in Google Search Console.
- `src/content/blog/sample-post.md` is a `draft: true` style sample: it never builds on the live site.
