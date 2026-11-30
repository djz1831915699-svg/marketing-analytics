# Café de Coral Hong Kong dining survey

Live survey: https://djz1831915699-svg.github.io/marketing-analytics/cafe-de-coral-survey/

Researcher response organizer: https://djz1831915699-svg.github.io/marketing-analytics/cafe-de-coral-survey/researcher.html

This website runs directly on GitHub Pages. It includes the bilingual 30-item questionnaire, seven question pages and review, eight randomized meal scenarios, independent meal-image assignment, language switching, device-local draft recovery, and downloadable JSON/CSV responses.

## How answers are handled

Answers stay in the respondent's browser. Completing the questionnaire saves a local record; it does not automatically deliver answers to a researcher or database. The completion screen labels this clearly and offers JSON and CSV downloads.

Researchers can import downloaded JSON records in `researcher.html`, validate all 30 answers and assignments, remove identical duplicates, view eight group counts, and export a combined CSV. The organizer keeps its own records only on that browser. Pretests are separated from main responses. Keep original JSON files as backups.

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
npx tsc --noEmit
```

The `pages-dist` directory contains the publishable website. The checked-in `index.html`, `researcher.html`, `assets/` and images in this directory are the published copy. Run `npm run pages:publish` to rebuild and copy the output when changing the source. GitHub Actions checks the independent frontend and the retained server implementation.

The original server source, protected dashboard, API handlers and database migrations remain in this folder for a future hosted data-collection service. They are not required for the current GitHub Pages website. No hosting login, production secret or participant database is included in this repository.

## Links and files

- `?preview=1`: inspect scenarios without saving a response.
- `?mode=pretest`: save a separately marked pretest record on the device.
- `?site=S01` through `S04`: recruitment source codes for Central, Mong Kok, Kwun Tong and Sha Tin; these are not last-visited branches.
- `questionnaire/`: Word/PDF questionnaire and matching CSV codebook.
- `GITHUB_SETUP.md`: Chinese user guide.

The convenience sample is not representative of Hong Kong. Question wording was drafted from the supplied presentation and variable dictionary; it is not a verbatim recovery of an unavailable earlier form.
