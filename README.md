# Karani

Karani helps you practice Purhépecha through Spanish. Learn a few words, revisit them on a spaced schedule, and listen to recordings at your own pace. The interface is in English.

## Try it locally

Use [Node.js 22.16 or later](https://nodejs.org/), preferably Node 24 LTS. From this folder run the following in Terminal.

```sh
npm install
npm run dev -- --hostname 127.0.0.1
```

Open [localhost:3000](http://localhost:3000). The public demo contains six example cards. No Google login, private spreadsheet or recordings are included. To run the core tests without installing packages, use `node --test tests/*.test.mjs`.

## Study

- **Lessons** introduce words in small batches. Explore composition, reading, meaning and context. Save your own mnemonic under Meaning.
- **Reviews** accept Spanish or English for meaning questions when a gloss is available. Try *jugar*, *play* or *to play* for *ch’anani*. The reverse question gives you Spanish and asks for Purhépecha. A missing stress accent earns one retry. Use **Typo** to retype a mistake.
- **Listening** works independently of the review schedule. Transcribe the Purhépecha recording or try **Hard mode** to hear Spanish, see the Spanish prompt and type the Purhépecha word. Check the information card after each answer. Combined tracks are excluded from Hard mode.
- **Settings** controls daily limits, lesson size, review load, mnemonic languages, English display, theme and stage names. Export progress before changing sites or browsers.

The learning stages are Kernel, Sprout, Stalk, Husk and Harvest. Provisional English translations are marked. Numbered references distinguish headwords from accepted alternatives. For instance, the sample for *akampa* links to Chamoreau, while *akamba* has separate INEA, Lathrop and AULEX references. The demo illustrates the workflow and is not a complete dictionary.

## Sharing a course

The [owner setup guide](SETUP.md) covers public recordings, the invite-only Cloudflare site, private Google Sheets access, the editor and the first invitation. Running the local demo or sharing the repository does not deploy a course.

Keep private data, audio, backups and credentials outside this folder. The offline import and local development server are for personal use. Use the protected Cloudflare build for a shared course.

## Project layout

| Location | Purpose |
| --- | --- |
| `lib/` | Lesson selection, grading, scheduling, rendering, audio and sync |
| `app/` | Local Next.js interface and course endpoint |
| `cloud/` | Protected learner API and separate owner editor |
| `scripts/` | Build the study site, check and publish audio, or import a local export |
| `tests/` | Node tests for learning, recordings, sync and access boundaries |

DM Sans and Fraunces are bundled with their licenses under `public/fonts/`. The source package grants no rights to redistribute a separate dictionary or recordings.
