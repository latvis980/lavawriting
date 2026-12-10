import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../site';
import { getPosts, postUrl } from '../posts';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: SITE.blog.name,
    description: SITE.blog.description,
    site: context.site ?? SITE.url,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: postUrl(post),
    })),
    customData: `<language>en</language>`,
  });
}
