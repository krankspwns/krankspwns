# Production releases

The Vercel Git integration deploys master on push. The ignore command in vercel.json skips changes confined to tooling, tests, documentation and other excluded paths. GitHub Checks and Vault Rush deploy run independently. Render must keep both the live and incoming maps compatible.

## Rate limits

Only a rate-limit status from the Vercel bot on master arms the GitHub retry workflow. It stores a cooldown timestamp in a seven-day Actions artifact. The timer checks at minutes 17 and 47 UTC while armed. GitHub may delay scheduled jobs. The latest deadline applies across commits. The timer disables itself when finished. Normal pushes do not need this timer or the old scheduled ChatGPT task.

Set the team-scoped VERCEL_TOKEN in GitHub Actions secrets for API retries. Never put it in the repository or logs. The timer uses the GitHub job token to enable and disable workflows. A missing Vercel token leaves native Git deployments working.

The retry checks the latest master, Checks, deployment history, changed paths and Render compatibility before submitting at most one production deployment. It verifies the deployed SHA and authenticated gateway map. A real build failure needs a fix. If an eligible retry fails due to missing credentials, update the secret, enable **Retry rate-limited Vercel release** in Actions and run it on master while the cooldown artifact still exists. A manual run cannot override an active deadline.
