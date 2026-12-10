# EduAnalytics Pro

A responsive student marks analysis website with dashboards, charts, student profiles, rankings, reports, and local data storage.

## Run locally

Open `index.html` directly, or run:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Publish to GitHub Pages

1. Create a public GitHub repository.
2. Push this project to the repository's `main` branch.
3. In GitHub: **Settings → Pages → Source → GitHub Actions**.
4. The included workflow will publish the site automatically.

The site uses browser local storage, so data remains in each visitor's browser.
