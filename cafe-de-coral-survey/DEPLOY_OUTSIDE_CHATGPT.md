# Run or deploy the survey outside ChatGPT

These steps use the included source and freshly compiled app. The external configuration is separate from the original hosting configuration. Participants use the resulting website without a ChatGPT account.

## 1. Prepare the application

Install Node.js 22.13 or later. Extract the package and open a terminal in its `app` directory:

```sh
npm ci
```

The package already includes `dist/`. To rebuild it after changing source:

```sh
npm run build
```

Use `wrangler.external.json` explicitly for the commands below. It points to the compiled server and client assets. The all-zero database ID is a placeholder for local use; replace it with your own database ID before external deployment. Keep the binding name `DB`.

## 2. Run locally with a separate database

Copy `config-secrets.example` to `.dev.vars` in `app`, then replace both placeholder values. Choose a long random `SESSION_SECRET` and your own `ADMIN_PASSWORD`. Do not commit `.dev.vars`.

```sh
npx wrangler d1 migrations apply DB --local --config wrangler.external.json
npx wrangler dev --config wrangler.external.json --local --port 8787
```

Open `http://localhost:8787/preview` to inspect the survey without submission. Use `http://localhost:8787/?mode=pretest` to exercise submission in the local database. Researcher access is `http://localhost:8787/admin` with your chosen password.

## 3. Create your own external database

Sign into your Cloudflare account. In its dashboard, create a D1 database named `cdc-dining-survey`, or choose another name for this new deployment. Copy its returned database ID and name into the existing `DB` entry in `app/wrangler.external.json`.

Authenticate Wrangler:

```sh
npx wrangler login
```

Apply the included migrations to this new database:

```sh
npx wrangler d1 migrations apply DB --remote --config wrangler.external.json
```

## 4. Publish and configure secrets

Choose a unique Worker name in `wrangler.external.json`, then publish:

```sh
npx wrangler deploy --config wrangler.external.json
npx wrangler secret put SESSION_SECRET --config wrangler.external.json
npx wrangler secret put ADMIN_PASSWORD --config wrangler.external.json
```

Enter each secret at its prompt. Use the same chosen values consistently on that deployment. These commands publish to your own Cloudflare account; the app's participant APIs require `SESSION_SECRET`, and researcher sign-in requires `ADMIN_PASSWORD`. Both must be set before recruiting respondents.

Wrangler returns the new URL. A custom domain may be configured through your hosting account. This package itself does not create a new host or database, transfer existing responses, or disclose the current site's credentials.

## 5. Check the new URL before recruitment

- Check the mobile layout and language switch.
- Submit a pretest at `/?mode=pretest`, confirm a receipt, and check its record under pretest mode in `/admin`.
- Verify researcher login and CSV download, and confirm that formal exports omit the pretest.
- Verify the page and images from a Hong Kong network without a ChatGPT login.
- Update the recruitment links and QR codes to the new host. Existing QR images still point to the current published site.

## Development checks

Run from `app` after installing dependencies and rebuilding:

```sh
npx tsc --noEmit
node tests/api-smoke.mjs
```

The integration check creates an ephemeral local database and does not contact the production database. The original `app/README.md` describes the questionnaire, experiment, variables, and sampling limits.

## Official configuration references

- [Worker configuration and D1 bindings](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [D1 setup](https://developers.cloudflare.com/d1/get-started/)
