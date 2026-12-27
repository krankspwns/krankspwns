# Production releases

Git pushes run Checks. The Vault Rush deploy workflow updates Render, then checks the signed production gateway and the compatibility of both the live and upcoming maps. Keep the old rules working until the last Vercel production build using them is retired. When changing VERSION, update the server's explicit compatibility list and test both snapshots. A successful Render build alone cannot confirm a working signed session.

The Vercel Git integration stays linked for source access. Automatic Git deployments are disabled in vercel.json. The owner's scheduled ChatGPT task **Release krankspwns production batches** submits the latest eligible master SHA directly to the connected Vercel project. It runs twice an hour after the initial cooldown. This task lives outside GitHub. It depends on active GitHub and Vercel connections.

For an urgent release, open the task and choose **Run now**. This runs the same release checks immediately. It does not bypass a provider cooldown. Avoid empty commits and redeploying old versions. Verify the SHA on Vercel, then check that /api/vault?health=1 reports authenticated true and the matching map. If the task is paused, reconnect or resume it before relying on automatic web releases.
