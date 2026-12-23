# Rising now

Google searches that are going up in India, refreshed hourly and published on GitHub Pages.

## Publish

1. Push these files to the `main` branch of a public repository.
2. In **Settings > Pages**, set **Source** to **GitHub Actions**.
3. In **Actions**, open **Update trends and publish** and choose **Run workflow**.

## Run locally

    node scripts/fetch-trends.mjs
    npx serve .

## What counts as rising

A topic is shown when it is in Google's latest feed and took off, or gained searches,
in the last 3 hours. It is hidden as soon as its search count falls.
Change `WINDOW_HOURS` in `scripts/trends.mjs` to adjust this.
