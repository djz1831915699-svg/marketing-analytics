> Full application source for the Hong Kong survey. Read [GITHUB_SETUP.md](GITHUB_SETUP.md) for the GitHub/Cloudflare connection and [DEPLOY_OUTSIDE_CHATGPT.md](DEPLOY_OUTSIDE_CHATGPT.md) for local setup. GitHub stores the source; the survey and its database run on an independent Cloudflare Workers deployment.

# Café de Coral Hong Kong Dining Survey

A bilingual 30-item survey for the Six Degrees MARK5310 course project. It measures past dining behavior and experience, then presents one randomly assigned hypothetical lunch scenario.

The questionnaire follows the latest presentation's A/B/C/D/E structure: 6, 14, 3, 4 and 3 items. Gender is optional intake metadata. The consent and eligibility confirmations are separate from the 30 items.

## Participant experience

- Traditional Chinese and English; answers survive language changes.
- Seven pages with progress, required-answer validation, back navigation and a review page.
- No preset scale answers. Q7–Q20 allow an explicit not-applicable response.
- Device-local draft recovery and a server-confirmed completion receipt.
- Each session receives one persistent experimental group and one independently randomized meal image.
- The public page requires no ChatGPT, GitHub or other visitor account.

## Experiment

Food quality, service efficiency and meal options each have two levels, yielding eight groups. Group order is 000, 100, 010, 001, 110, 101, 011, 111. Assignment uses server-side cryptographic randomness. Each group has probability 1/8; equal completed cell sizes are not guaranteed.

The meal is independently selected from three supplied concept images: curry beef brisket and tendon rice, boneless Hainanese chicken with red rice, and BBQ pork four-treasure rice. All scenarios use HK$48 and include a drink. Service waiting times are 8–12 minutes or 4–8 minutes. Every scenario is explicitly hypothetical.

The meal image is a nuisance factor, not a fourth manipulated improvement. Include meal indicators in experimental analysis. Preserve randomized assignment; do not reassign respondents based on their answers.

## Data and researcher access

The application stores real submissions in D1. The preview at /preview never submits. The pretest link /?mode=pretest uses a separate cookie and records marked PRETEST_RESPONSE; the main study uses mode=live. Formal data exports exclude pretests.

The password-protected /admin dashboard provides group counts, customer-segment summaries, recent submissions, recruitment links and CSV export. Credentials are runtime secrets. Nothing in the source grants access to response data.

The CSV has one respondent per row, the original Q1–Q30 variable names, assignment, meal, recruitment code, timestamps and duration. Not-applicable ratings become empty cells with separate indicators. Responses under 60 seconds are flagged for human review, not deleted.

Source codes S01–S04 denote recruitment locations (Central, Mong Kok, Kwun Tong and Sha Tin), not the respondent's last-visited branch. Recruitment is a convenience sample; do not describe it as representative of Hong Kong.

## Development

Use Node.js 22 or later:

1. Install dependencies with npm ci.
2. Set SESSION_SECRET and ADMIN_PASSWORD in an untracked .dev.vars file.
3. Keep the D1 binding DB in .openai/hosting.json. For independent hosting, use wrangler.external.json and your own D1 database ID.
4. Run npm run build, then apply the included migrations with npx wrangler d1 migrations apply DB --local --config wrangler.external.json.
5. Run npm run dev.

Do not commit .dev.vars, environment files, collected responses or access codes. Existing migration files are immutable; generate a new migration when the schema changes.

For production, configure the two secrets through the hosting service, apply schema migrations, and deploy the built Cloudflare Worker with its static assets. The source includes no production credentials.

## Verification

- npx tsc --noEmit
- npm run build
- node tests/api-smoke.mjs

The integration check runs the built Worker and real API handlers with an ephemeral Miniflare database. All fixture responses are isolated from production. It checks enrollment, validation, assignment persistence, mode separation, authorization, duplicate submissions, missing-value export and origin/cookie handling.

The Word questionnaire and CSV codebook are generated from lib/survey.json, the same source the web interface uses. Validate wording with a real pretest before interpreting collected responses.

## Provenance

Question structure: Presentation1.pptx and the existing Q1–Q30 field dictionary. Group order: experiment_design_matrix.pdf. Meal illustrations: the supplied three-meal concept image. Exact question wording has been drafted to match those constructs; it should not be treated as a recovered verbatim copy of an unavailable earlier form.
