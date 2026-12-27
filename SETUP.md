# Karani owner setup

Use a fresh copy of this source folder for a public upload. Do the setup in a separate working copy on your computer. The code, public audio library and invite-only study site can be updated independently.

## 1. Share just the code

Open your repository on GitHub. Choose **Add file → Upload files**, or the existing-file upload link on an empty repository. Drag the contents of the freshly unzipped Karani folder into the window. Check that README.md and package.json are at the top level. On a Mac, press Command + Shift + . in Finder to reveal .gitignore and the other hidden configuration files. Check the file list before committing under your own account. Upload the files themselves, not a single ZIP.

The only course file here is data/demo.json. Keep the original study archive, private TSVs, workbook, .env files, service account keys, progress backups and local audio outside the repository. A browser upload can include files ignored by Git. Never drag a working copy into GitHub after installing packages or adding local data. The public repository needs no Cloudflare or Google credentials.

## 2. Put your recordings online

Install [Node 24 LTS](https://nodejs.org/) if necessary. In Terminal, type `cd ` with a trailing space, drag the extracted Karani folder onto Terminal, then press Return. The example assumes your folder is Downloads/audio. Substitute its actual path if needed.

```sh
node scripts/audio.mjs "$HOME/Downloads/audio"
```

This first command checks names, file sizes and MP3 headers locally. Compare counts to your folder. Duplicate tracks stop the upload. Unmatched files, subfolders and symlinks are skipped. The script copies matching MP3s as-is, including embedded metadata. Use a folder containing only recordings cleared for public access.

| Local filename | Public path | Playback |
| --- | --- | --- |
| P00001_ch-anani_pur.mp3 | /audio/P00001_pur.mp3 | Purhépecha and transcription |
| P00001_ch-anani_es.mp3 | /audio/P00001_es.mp3 | Spanish and Hard mode |
| P00001_ch-anani_both.mp3 | /audio/P00001_both.mp3 | Combined fallback |

The Word ID and final suffix identify each track. The middle spelling can change. Files on your computer keep their names. Every matching file will be public, even if the corresponding word is on hold. No Drive upload or new Sheet columns are necessary. Keep the original Vocabulary column AA named **Audio**. For local workbook imports, optional appended columns **Audio Purhépecha** and **Audio Spanish** were AU and AV in the original layout. The shared course uses the audio manifest, so those cells can stay blank.

When ready, sign in to the correct Cloudflare account and publish. Choose a workers.dev subdomain if prompted. The deployment name is **karani-audio**. Check that it is unused or already holds your audio before continuing.

```sh
npx --yes wrangler@4 login
node scripts/audio.mjs "$HOME/Downloads/audio" --publish
```

Open the resulting address in a private browser window. Play the sample there, then open `/tracks.json` on that same address. Paste the base address into **Listening → Shared audio → Connect audio** to test on one browser. Set AUDIO_ORIGIN in step 4 for everyone. Each publish replaces the audio deployment with the contents of the complete folder. Use the same command after splitting or correcting tracks. Allow several minutes for caching. This is a public asset service. Anyone with a URL can play or download a file.

## 3. Deploy the empty study site

Use Cloudflare Workers Free with Access for a small invited group. The free static file limits are 20,000 files per Worker and 25 MiB per file. Check [current limits](https://developers.cloudflare.com/workers/platform/limits/) and [Access plan details](https://www.cloudflare.com/plans/zero-trust-services/) before growing the group. No R2 bucket, domain purchase or GitHub integration is required. Check the names karani and karani-editor are available in your account first.

Start in the Karani folder. This build includes no workbook or course snapshot. Optionally append the path to your existing private Purhepecha_course_map.tsv to the first command, as in `node scripts/live.mjs "$HOME/Downloads/Purhepecha_course_map.tsv"`. This preserves the curated ordering and topic assignments. Without it, the live course uses the Sheet’s topics, priorities and IDs. Only re-run the build with that file when changing code or the local curriculum map.

```sh
node scripts/live.mjs
cd cloud
npm install
npx wrangler login
npm run check
npm run deploy:editor
npm run deploy:study
cd ..
```

The check runs two Wrangler dry runs. Stop on any error before continuing. The private karani-editor Worker has no public route. The karani Worker serves the interface and calls the editor over an internal binding. The production study API refuses requests until configured. No need to deploy the local Next.js server.

## 4. Enable invitations and connect Google Sheets

1. In [Cloudflare](https://dash.cloudflare.com/), open **Workers & Pages → karani → Access**. Require sign-in for the production Worker, including its workers.dev address. Use an **Allow** policy with an exact list of email addresses. Start with only your email. Enable [one-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/) as an identity provider. Avoid an unrestricted allow policy. Preview URLs are disabled in both study configs. Leave karani-audio public.
2. Open the study URL and its `/api/session` in a signed-out window. Both should require sign-in. In the Access application, copy the **Application Audience (AUD) tag**. In Zero Trust, find your team domain, such as yourteam.cloudflareaccess.com.
3. Keep both Google Sheets **Restricted**. Use a native Google Sheet with the Sheets API enabled. Share the master with the reader service account as Viewer. Share a private test copy with the separate editor service account as Editor. Do not share either with learners. Keep the writer off the master during setup. Service accounts need no project-wide Editor role.
4. In each Worker's **Settings → Variables and Secrets**, choose **Secret** and add the values below. Save and deploy each configuration. A Sheet ID is the part between `/d/` and `/edit` in its own URL. Copy the exact values without extra quotes. For a service account JSON key, use the whole file in the encrypted secret. Keep credentials out of source, chat and browser code. If a key is needed, create it in [Google Cloud → Service Accounts](https://console.cloud.google.com/iam-admin/serviceaccounts) under the respective account's Keys tab. Store it securely outside the project, restrict access and revoke unused keys.

| Worker | Secret | Value |
| --- | --- | --- |
| karani | TEAM_DOMAIN | Team hostname alone, ending in .cloudflareaccess.com |
| karani | ACCESS_AUD | The study application's audience tag |
| karani | OWNER_EMAIL | The single email you use to sign into Access |
| karani | SHEET_ID | Master spreadsheet ID |
| karani | READER_JSON | Reader service account JSON |
| karani | AUDIO_ORIGIN | The full https address of karani-audio on workers.dev without a path |
| karani-editor | EDITOR_SHEET_ID | Separate test spreadsheet ID |
| karani-editor | EDITOR_JSON | Editor service account JSON |
| karani-editor | EDIT_ENABLED | Omit for read-only. Set to test only after checking the target. |

The reader uses the read-only Sheets scope. The writer uses the Sheets scope on files shared with it. Google permissions apply across the file. Protect source, formula and ID ranges in Google Sheets. The code permits only four fields through the editor.

## 5. Check the app before inviting friends

- Sign in as owner. Check **Settings → My course** for a sync time. Look up P00001 in Vocabulary and play all three tracks from Reading. In Listening, turn on practice and try Hard mode. Check your review dates afterwards.
- Open **Settings → Open editor**. It should say **Test spreadsheet**. Change EDIT_ENABLED to `test` on karani-editor, deploy the secret, reload the app and make a reversible change to a mnemonic. Confirm the correct cell changed on the copy alone. Restore the old value. The main study feed always reads the master.
- Add one trusted friend to the Access allowlist. Confirm they can sign in, see no editor button and cannot save or list editor data. From their signed-in browser, the following optional read-only check in the developer console should return 403. In a signed-out window, verify the study URL still requires sign-in.

```js
(await fetch('/api/admin/list', {
  method: 'POST',
  headers: {'Content-Type':'application/json','X-Karani':'admin'},
  body: JSON.stringify({kind:'mnemonic',page:0,query:'',filter:'all'})
})).status
```

- When satisfied, disable editing first. Grant the editor account Editor access to the master, replace EDITOR_SHEET_ID with the exact master ID, reload and check **Course spreadsheet**. Set EDIT_ENABLED to `live` only when ready. Test mode cannot write to the master when both IDs match. Revoke access to the copy if no longer needed. To stop writes, remove EDIT_ENABLED and revoke editor access in Sheets.
- On the old site choose **Settings → Export progress**, then **Restore progress** on the new site. Check personal notes and review dates. Keep the backup private. Login controls access. Progress, preferences and personal notes stay in this browser, separated by sign-in. They do not sync across devices. Local recordings stay in IndexedDB. Use a separate browser profile on shared computers.

## 6. Maintain the course

Keep IDs stable and row 1 as headers. Karani reads Vocabulary, Answers and Source profiles directly. It loads on sign-in and refreshes on the idle dashboard. The browser rechecks after four minutes and the edge cache lasts up to a minute. **Settings → Refresh course** bypasses both for the owner. In-progress sessions are protected from background refresh. Reuse the last successful course if a reading error occurs after successful sign-in. No spreadsheet export or code deployment is needed for routine edits.

| Queue | Key | Editable cell | Effect |
| --- | --- | --- | --- |
| Mnemonics | Word ID | Vocabulary X, Mnemonic | Shared reference note, independent of personal notes |
| English | Word ID | Vocabulary E, English confirmed? | Confirmed removes the provisional label. Revise hides the gloss and excludes it from grading. Edit the translation itself in Vocabulary D. |
| Answers | Answer ID | Answers G, Decision | A variant needs Same + accept and a matching calculated alternative in Vocabulary. Check that formulas recalculate after edits. |
| Needs review | Case ID | Needs review G, Case status | Tracks editorial decisions separately from grading |

Use **All records** to find an existing value, search by word or ID, select a record, then **Review change → Save to Sheet**. The editor rechecks the ID, column and previous value immediately before a single-cell write. Avoid sorting or editing the same row concurrently. Google Sheets does not make the check and write atomic. Use Sheet version history to inspect or undo changes.

Only eligible Chamoreau entries are served. A matching spelling and meaning require clear cues for prompts that would otherwise be ambiguous. English display can be disabled independently of grading. Numbered footnotes refer to source entry IDs, with English translation status displayed separately.

If sign-in fails, check the Access domain, audience and allowlist. If the course fails, check reader sharing, the native Sheet ID, tab names, row 1 headers and Sheets API status. For a quota warning, wait a minute before retrying. If new audio is missing, open the public manifest and verify the Word ID and suffix, then refresh. Locally attached recordings have priority.

[Cloudflare Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [Token validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) · [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [Google Sheets limits](https://developers.google.com/workspace/sheets/api/limits) · [Google key management](https://cloud.google.com/iam/docs/best-practices-for-managing-service-account-keys)
