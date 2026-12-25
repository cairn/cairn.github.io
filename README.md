# Cairn Software

The [Cairn Software website](https://cairn.github.io): an independent software studio building a terminal-based coding agent.

## Design

The page is one night's walk. A small stone robot with a lantern leads from the first screen through the camp, the trail, the gate, the valley and the fire to the summit, and each place explains one part of Cairn. Scrolling tells the whole story, and everything that can be pressed is an extra. Visitors who prefer less motion get the same words and pictures as an ordinary page, and everything the page says about Cairn is in the HTML, so it can be read without a script (only the session on the first screen needs one).

- `index.html` and `assets/page/`: the built page. Do not edit these by hand.
- `assets/`: favicons and the picture for shared links.
- `public/`: static brand assets (avatar, icon, banners), served unchanged.
- `source/`: what the page is built from. All text stands in `source/src/data/` and `source/src/sections/`. The pictures and shapes in there are finished files.
- `record/`: the small project that Cairn works on in the page, the script that records it, and the recording. Nothing of it is published.

## Changing the page

```sh
cd source
bun install
bun run dev      # a local preview
bun run check    # types, with tsrs
bun run build    # writes index.html and assets/page at the root of the repository
```

Commit the source together with the built files.

## Cairn's screens

What the page shows of Cairn is a recording, copied cell by cell. No provider was connected for it: Claude answered Cairn's requests over a local address, and Cairn, its edits and the tests are real. It is a development build of 22 December 2026 that also calls itself 0.5.0: the released 0.5.0 still marks its tools with emoji. To record it again, with whichever model your Cairn starts with:

```sh
cd record
bun record.ts                              # gives Cairn the jobs in jobs.ts and says where cairn-run.json is
bun draw.ts path/to/cairn-run.json         # writes frames.ts and recorded.ts in source/src/data
```

A new run says other things, so the marks in `draw.ts` and the words in `source/src/data/job.ts` have to follow it.

## Publishing

There is no build step on the server. GitHub Actions assembles `dist/` from `index.html`, `assets/`, and `public/` and publishes it to GitHub Pages on pushes to `main` (see `.github/workflows/deploy.yml`). To preview the built page, serve the repository root with any static file server.

Pull requests that touch the site are checked by `.github/workflows/check.yml`: known vulnerabilities, types, and whether the committed page is the one `source/` builds. The same check runs every Monday. Dependabot opens update pull requests once a month. It does not rebuild the page: before merging one that changes `source/`, run `bun run build` on its branch and commit the result.

## Typefaces

Cairn Sans, which is Hubot Sans with one glyph of Mona Sans (the zero), and Iosevka, all under the SIL Open Font License. The licence texts are in `public/fonts/`, and those of the bundled libraries in `public/LICENSES.md`.
