# Abhyuday Rakam Portfolio

Personal portfolio built with static HTML, CSS and JavaScript, bundled by Vite.

Live site: https://abhyudayrakam.tech/

## Develop and build

```sh
npm ci
npm run dev
npm run build
```

Production files are generated in `dist/`. Dependencies and build output are intentionally excluded from Git.

Never commit credentials or `.env` files.

## Deployment (Cloudflare Workers)

Pushes to `main` are built and deployed by Cloudflare Workers Builds.

The Worker name in `wrangler.jsonc` matches the existing Cloudflare project.
The Worker serves only the built files in `dist/`; no server-side code is needed.

In Cloudflare, open the Worker, then Settings > Build:

- Production branch: `main`
- Root directory: repository root
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

Save these settings before retrying deployment. Cloudflare Workers Builds requires
its build command to be configured in the dashboard; the custom build command in
`wrangler.jsonc` is for local Wrangler usage.

The explicit assets configuration avoids Wrangler's automatic framework setup.

## Contact email delivery

The contact form sends submissions through [Formspree](https://formspree.io/).
The recipient address and spam settings are managed in the Formspree dashboard,
and the free plan has a monthly submission limit.

The form uses native required/email validation, a honeypot, and an AJAX request
with a timeout and visible failure feedback. If JavaScript is unavailable, it
submits directly to Formspree, which shows its own confirmation page.
No email credentials or API keys are stored in this repository.
