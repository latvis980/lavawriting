// Blog posts are Markdown files in src/content/blog. The file name becomes the
// address: how-i-write.md → lavawriting.com/blog/how-i-write
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    /** One or two sentences. Google shows it under the title in search results. */
    description: z.string().max(180),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    /** Drafts show in the preview on your Mac, never on the live site. */
    draft: z.boolean().default(false),
    /** A picture for when the post is shared (1200 × 630), in public/img. */
    image: z.string().optional(),
  }),
});

export const collections = { blog };
