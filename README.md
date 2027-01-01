This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Robot check (Cloudflare Turnstile)

Protects email sign-in, sign-up and password reset. Off until it is set up, in this order:

1. Create a Turnstile widget in Cloudflare for `the-coffee-journal.com`.
2. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (the public site key) in Vercel for Production, then redeploy.
3. In Supabase, under Authentication → Attack Protection, turn on CAPTCHA with Turnstile and the **secret** key.

Never do step 3 before step 2 is live, or nobody can sign in with a password. To turn it off, undo step 3 first.
Supabase is shared by all environments, so password sign-in on preview and local builds then needs a working key as well.

## Cloudflare AI for bag scans

Bag scans and roaster-name clean-up can run on Cloudflare Workers AI, which has a free daily allowance. Gemini takes over if Cloudflare fails, is slow or runs out. Off until it is set up, in this order:

1. Run the `cloudflare_ai` migration.
2. In Cloudflare, under Workers AI → Use REST API, create a Workers AI API token and copy the account ID.
3. In Vercel, set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN` (as a sensitive value) for Production, then redeploy.
4. In Admin → AI Roaster Cleanup, choose **Admins** to try it yourself, then **Everyone**.

To turn it off, choose **Off** there. No redeploy is needed.
