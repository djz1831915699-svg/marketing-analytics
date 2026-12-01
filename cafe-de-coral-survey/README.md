# Café de Coral Hong Kong dining survey

Live survey: https://djz1831915699-svg.github.io/marketing-analytics/cafe-de-coral-survey/

Researcher response organizer: https://djz1831915699-svg.github.io/marketing-analytics/cafe-de-coral-survey/researcher.html

This website runs directly on GitHub Pages. It includes the bilingual 30-item questionnaire, seven question pages and review, eight randomized meal scenarios, independent meal-image assignment, language switching, device-local draft recovery, and downloadable JSON/CSV responses.

## How answers are handled

Submitting the completed questionnaire sends all 30 answers and the experiment assignment through FormSubmit to **jdiaoad@connect.ust.hk**. The email also includes the response ID, recruitment source, optional gender, timestamps, customer segment, JSON and CSV. Pretests are clearly marked in the email subject and data. The consent text describes this delivery route.

The completion screen confirms submission only after the email service acknowledges acceptance. Drafts and a complete backup remain in the respondent's browser. Failed sends remain available for retry. An accepted record is not resent on repeated clicks; ambiguous network failures can still produce duplicates, so deduplicate received mail by `response_id`. JSON/CSV downloads are optional backups.

Existing responses saved under the old local-only version are not silently uploaded. Reopening the site on the original browser offers an explicit consent-and-send action. Other devices' records cannot be retrieved remotely.

Researchers receive each response in the mailbox. They can also import downloaded JSON backups in `researcher.html`, validate all 30 answers and assignments, remove identical duplicates, view eight group counts, and export a combined CSV. This organizer processes files on that browser; it does not read the inbox automatically. Pretests are separated from main responses. Keep original files as backups.

## Questionnaire and experiment

The A/B/C/D/E sections contain 6, 14, 3, 4, and 3 items. Gender is optional intake metadata, separate from the 30 questions. Consent and eligibility confirmations are separate.

Food quality, service efficiency and meal options each have two levels: eight groups in order 000, 100, 010, 001, 110, 101, 011, 111. Groups and one of three supplied meal illustrations are independently randomized in the browser with cryptographic randomness, and retained for that browser session. Equal completed group sizes are not guaranteed.

All scenarios use HK$48, one drink and hypothetical waiting times of 8–12 or 4–8 minutes. Illustrations are a nuisance factor, not a fourth manipulated improvement. Keep the assigned group and control for meal images in analysis.

## Build and verify

Use Node.js 22.13 or later, then run:

```sh
npm ci
npm run pages:build
npm run test:local
npm run test:email
npx tsc --noEmit
```

The `pages-dist` directory contains the publishable website. The checked-in `index.html`, `researcher.html`, `assets/` and images in this directory are the published copy. Run `npm run pages:publish` to rebuild and copy the output when changing the source. GitHub Actions checks the independent frontend and the retained server implementation.

The original server source, protected dashboard, API handlers and database migrations remain in this folder for a future hosted data-collection service. They are not required for the current GitHub Pages website. Email delivery uses an activated FormSubmit recipient token in `lib/email-delivery.ts`; it is a public form identifier, not a secret. No mailbox password, API secret or participant database is included in this repository. Changing the recipient requires activating the new address and verifying a received pretest before publication.

## Links and files

- `?preview=1`: inspect scenarios without saving a response.
- `?mode=pretest`: send a separately marked pretest response and keep a device backup.
- `?site=S01` through `S04`: recruitment source codes for Central, Mong Kok, Kwun Tong and Sha Tin; these are not last-visited branches.
- `questionnaire/`: Word/PDF questionnaire and matching CSV codebook.
- `GITHUB_SETUP.md`: Chinese user guide.

The convenience sample is not representative of Hong Kong. Question wording was drafted from the supplied presentation and variable dictionary; it is not a verbatim recovery of an unavailable earlier form.
