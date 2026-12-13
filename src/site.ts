// Everything about the site that isn't page text: names, addresses, store links.
// On Mac launch day (12 January 2027), set `macLive: true` and push: the Mac
// buttons then go straight to the App Store.

export const SITE = {
  url: 'https://lavawriting.com',
  name: 'Lava',
  /** Used in page titles and for Google: the words people actually search. */
  tagline: 'A calm writing app for Mac and Windows',
  author: 'Ksenia Latvis',
  lang: 'en',

  blog: {
    name: 'ADHD charisma',
    description:
      'Notes on writing, working and living with a mind that wanders off mid-sentence. By Ksenia Latvis, who made Lava.',
  },

  /** Lava's official page. Every "everything about Lava" link goes here. */
  lavaPage: 'https://diamondoctopus.com/lava',
  privacy: 'https://diamondoctopus.com/lava/privacy',
  support: 'https://diamondoctopus.com/lava/support',
  studio: 'https://diamondoctopus.com',
  email: 'hi@diamondoctopus.com',

  /** Google Tag Manager: the same container as diamondoctopus.com, so both sites report to one Google Analytics. */
  gtm: 'GTM-W4B559CZ',

  mac: {
    live: false,
    launch: '12 January 2027',
    store: 'https://apps.apple.com/app/id6831366661',
  },
  windows: {
    store: 'https://apps.microsoft.com/detail/9MV3MQ2P0BT0',
  },
} as const;

/** Where the Mac button goes: the App Store once Lava is out, the Lava page (with its "email me" form) before. */
export const macLink = SITE.mac.live ? SITE.mac.store : SITE.lavaPage;
