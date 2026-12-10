# lavawriting.com

Lava's own small site, with the blog **ADHD charisma**. The plan behind it (why it exists, what goes where, the steps) is in the Lava repository: `docs/LAVAWRITING.md`.

- **Home** (`/`): about Lava, in words of its own, with the live lava.
- **Blog** (`/blog`): ADHD charisma. One Markdown file per post in `src/content/blog`.
- **About** (`/about`).
- Made automatically: `/rss.xml`, `/sitemap-index.xml`, the 404 page.

Lava's official page stays **diamondoctopus.com/lava**. This site links to it, and never copies its text.

## Publishing a post

1. Write the post in Lava, in its own folder in Writing. Drafts stay there.
2. When it's ready, ask Claude: "publish my post _name_". Claude copies the file into `src/content/blog`, adds the few lines at the top (title, description, date), shows you the preview and publishes it once you say yes.

The lines at the top of every post look like this:

```
---
title: "How I write with brown noise"
description: "One or two sentences. Google shows them under the title."
date: 2027-01-20
---
```

Add `draft: true` to keep a post off the live site (it still shows in the preview on your Mac).

The file name becomes the address: `brown-noise.md` → `lavawriting.com/blog/brown-noise/`. Pick it once and don't change it, or old links break.

## On your Mac

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:4321. `npm run build` makes the finished site in `dist/`.

## Going live

The site runs on **Railway**, like the studio site. Every change that reaches `main` on GitHub is built and published by Railway, usually within two minutes. `server.mjs` is the small web server that sends out the finished pages. Railway finds the build and start commands in `package.json` by itself, and `.node-version` keeps it on Node 22. The **Build** workflow on GitHub (`.github/workflows/build.yml`) only checks that the site still builds.

## Things to change by hand

- **Mac launch day (12 January 2027):** in `src/site.ts`, set `live: true` under `mac`. The Mac buttons then go straight to the App Store.
- **The sharing picture** (`public/img/og.png`) is made from the home page. After changing the home page's headline, run `node scripts/make-og.mjs` with the preview going.
