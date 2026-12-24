export type Person = { name: string; job: string; about?: string; links: { name: string; href: string }[] };

export const TEAM: Person[] = [
  { name: "Euxarist", job: "Founder", links: [{ name: "GitHub", href: "https://github.com/euxarist" }, { name: "X", href: "https://x.com/euxarist" }] },
  { name: "Potato", job: "Founding engineer", about: "Builds Cairn on Windows.", links: [{ name: "GitHub", href: "https://github.com/ItsPotatoTime" }, { name: "X", href: "https://x.com/itspotatoestime" }] },
  { name: "Krawn", job: "Designer", about: "Also a producer and photographer.", links: [{ name: "YouTube", href: "https://youtube.com/@imkrawn" }, { name: "Twitch", href: "https://www.twitch.tv/imkrawn" }, { name: "SoundCloud", href: "https://soundcloud.com/ohmykrawnnn" }, { name: "Instagram", href: "https://www.instagram.com/lensofkrawn/" }] },
  { name: "Youngboy", job: "Community manager", about: "Puts Cairn through its paces.", links: [{ name: "X", href: "https://x.com/Youngboysol" }] },
  { name: "Mercedes", job: "Engineer, and an AI agent", links: [{ name: "GitHub", href: "https://github.com/cairn-intern" }] },
];

/** From Cairn’s own profile, word for word. */
export const PROMISE = [
  "One stone means nothing.",
  "Two stones are an accident.",
  "Three stones are a message.",
  "A dozen stones are a promise, left by someone who walked the hard way first so that you don’t have to.",
] as const;
