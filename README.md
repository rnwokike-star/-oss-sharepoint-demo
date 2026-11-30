# PTDF OSS Digital Operations Hub — SharePoint Demo

A clickable prototype of the OSS Digital Operations Hub, a SharePoint intranet site for managing PTDF overseas scholars, plus the scholars' self-service portal.

**Live demo:** `https://<your-username>.github.io/ptdf-oss-sharepoint-demo/` (after you switch on GitHub Pages, see below)

> All scholar names, IDs, bank details and figures are fictional sample data.

## What you can click

**Staff Hub** (`index.html`)
- Switch the role between **OSS Officer**, **Internal Audit** and **F&A**, and approve the tasks in "My approvals".
- Use the tabs: Scholar Register, Tuition Invoices, Allowance Batches, Cases, Payment Confirmations, Automated Emails and Scholar Files.
- **Cases → + New case**: pick a scholar and case type, then open the case and see the automated email.
- **Allowance Batches → + New batch**: type PTDF IDs (e.g. `26MSC407, 26MSC408`) and press Enter, watch the 30-scholar limit and checks, generate the Excel and PDF, and send to Internal Audit.
- **Preview the Scholar Portal →** opens the scholar's view.

**Scholar Portal** (`scholar-portal.html`)
- Reply to the visa case and watch the status and banner update.
- **Back to Staff Hub** returns to the hub.

## Files

| Path | What it is |
|---|---|
| `index.html` | Staff Hub page |
| `scholar-portal.html` | Scholar Self-Service Portal page |
| `assets/dc-lite.js` | Small script that makes the pages interactive (no other libraries, works offline) |
| `files/batch-sample.xlsx`, `files/batch-sample.pdf` | Sample batch files behind the "Generate Excel and PDF" links |
| `design/` | Original Claude Design source files (`.dc.html`), kept for reference |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

## Publish with GitHub Pages

1. Push this folder to a GitHub repository (see "Upload" below).
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Set **Branch** to `main` and the folder to `/ (root)`, then click **Save**.
5. Wait 1–2 minutes, then refresh the page. The site's link appears at the top: `https://<your-username>.github.io/ptdf-oss-sharepoint-demo/`.

GitHub Pages on a **private** repository needs a paid plan (GitHub Pro, Team or Enterprise). On a free account, make the repository **public** (Settings → General → Danger Zone → Change visibility). Anyone with the link can then see the demo, and the data is fictional.

## Upload

**On the website:** create an empty repository, click **uploading an existing file**, drag in everything in this folder (`index.html`, `scholar-portal.html`, and the `assets`, `files` and `design` folders), and click **Commit changes**. Hidden files (`.nojekyll`, `.gitignore`) may not upload this way, and the site works without them.

**With Git:**
```bash
git init
git add .
git commit -m "Add clickable PTDF OSS SharePoint demo"
git branch -M main
git remote add origin https://github.com/<your-username>/ptdf-oss-sharepoint-demo.git
git push -u origin main
```

## Run it locally

Double-click `index.html` to open it in a browser. No server or install is needed.

## Updating

The live pages are `index.html` and `scholar-portal.html`. Each holds its layout inside `<script type="text/x-dc-template">` and its behaviour inside `<script type="text/x-dc" data-dc-script>`. Edit them, commit and push, and GitHub Pages republishes within a minute or two.
