# Placement Institute: website + AI career copilot

The career readiness and placement website, with the same design and features as the Claude artifact, packaged as one Node.js app for **Google Cloud Run**.

| Part | What it uses |
|---|---|
| Website | `public/`: the original pages, motion design, assistant and career copilot |
| Server | Node.js 22 + Express 5 (`server.js`): serves the site and the API |
| Database | **Firestore** (Native mode). Chosen over Cloud SQL because the data is small JSON documents, it needs no server, has a free tier and scales to zero with Cloud Run |
| Owner login | Email + password set by the owner with `npm run owner-password` (scrypt hash in the database, 5 wrong tries lock it for 15 minutes). Google sign-in for `TEAM_EMAILS` is optional |
| Student accounts | Sign up / sign in with email, phone and password; each account has its own private career dashboard |
| AI assistant | Claude API (`claude-opus-5-6`) through `/api/ai`. The key stays on the server; each visitor is rate limited |
| Secrets | Env vars locally (`.env`), Google Secret Manager on Cloud Run |

`public/claude-shim.js` gives the website the same `window.claude.use(...)` features it had as an artifact (database, user id, AI, voice, downloads), now backed by this server and the browser's built-in speech features. That is why the original page code is almost unchanged.

## API

| Method and path | Who | Purpose |
|---|---|---|
| `GET /api/content` | everyone | Companies, jobs, stories, open batches, trainers, public settings (fee, dates, email, address) |
| `GET /api/{companies,jobs,stories,batches,trainers}` | everyone | One list |
| `PUT /api/{companies,jobs,stories,batches,trainers}/:id` | team | Create or update |
| `DELETE /api/{companies,jobs,stories,batches,trainers}/:id` | team | Remove |
| `GET /api/site/settings`, `PUT /api/site/contact` | team | Website settings: fee, next start, schedule, email, phone, address, hours |
| `POST /api/apply` | everyone | The three website forms (student, company, university); name, phone and email required; rate limited |
| `GET /api/me/applications` | visitor | The visitor's own applications and their status (no team notes) |
| `GET /api/admin/overview` | team | Dashboard numbers, to-do list, 14-day trend, batches, activity |
| `GET /api/admin/leads`, `PATCH/DELETE /api/admin/leads/:id` | team | Applications: status, batch, owner, notes, edits |
| `GET /api/admin/leads.csv?kind=` | team | Export to Excel |
| `GET /api/admin/learners`, `GET /api/admin/log` | team | Career-dashboard users; activity log |
| `GET/PUT /api/site/inbox` | team | Done/archived state of handed-over requests |
| `GET /api/requests` | team | Requests the assistant handed to the team |
| `GET/PUT /api/me/requests` | visitor | The visitor's own handover requests |
| `GET/PUT/DELETE /api/me/profile` | visitor | The visitor's private career profile |
| `POST /api/ai` | visitor | One Claude step for the assistant (rate limited) |
| `GET /api/auth/config`, `GET /api/auth/me`, `POST /api/auth/owner`, `POST /api/auth/google`, `POST /api/auth/logout` | | Owner sign-in |
| `POST /api/account/signup`, `/signin`, `/signout`, `/password`, `/reset`; `GET/PUT/DELETE /api/account` | everyone / account | Student accounts |
| `GET /api/admin/users`, `POST /api/admin/users/:id/reset-link`, `DELETE /api/admin/users/:id` | owner | Accounts list, password reset links, delete |
| `POST /api/track`, `GET /api/admin/traffic` | everyone / owner | Page views (no cookies, no third parties) |

"Visitor" endpoints use the signed-in account's private id; for someone not signed in they fall back to an anonymous random id kept in the browser (header `X-Visitor-Id`). When a visitor creates an account, what they saved before moves into it. Reading the public site and talking to the assistant need no login, so the public can use them; every endpoint that changes site content, or reads the team inbox, requires team sign-in.

## Dashboards

**Live on Netlify.**
- Website: https://placement-institute-pk.netlify.app. The API runs as a Netlify Function (`netlify/functions/api.mjs`, the same Express app) with Netlify Blobs (store `pi-data`) as the database. Function settings: `SESSION_SECRET`, `ALLOWED_ORIGINS`, `SITE_URL`.
- Admin portal: https://placement-institute-admin.netlify.app, a separate Netlify site (`dist/admin-portal`) that forwards `/api/*` to the website. It is behind Netlify Team protection, and then the owner password.
- Build: `node scripts/build-site.mjs c --public --live`. Deploy: `netlify deploy --prod --dir dist/site --functions netlify/functions --no-build`, then `netlify deploy --prod --dir dist/admin-portal --site placement-institute-admin --no-build`.
- Owner password: `npm run owner-password` (needs the Netlify CLI, logged in, in this folder). Run it again any time to change it.
- Forgotten student password: in the admin portal, Accounts, Reset link, then email the link to the student.

**Admin dashboard** (owner sign-in). Overview with numbers, to-do list, 14-day trend, pipelines, batches and activity; student applications, company requests and university requests, each with a status pipeline, batch, "handled by", notes, history, email templates and Excel export; the assistant inbox; learners using the career dashboard; the talent pool; batches, jobs, partner companies, success stories and trainers; website settings (fee, next start, schedule, email, address) that replace the placeholders on the site; and an activity log. The team contacts people by email only.

**Student dashboard: `/my-career`** (sign up or sign in; "Sign in" is in the header). Readiness score and skills, applications with live status (set by the team), next steps, 8-week plan, matching and saved jobs, documents (CV builder), profile, interview practice, talent pool, download or clear my data.

**Static site (Netlify).** `npm run build:site` makes `dist/version-*`. A static host has no server, so the build adds `demo-api.js`: it answers the `/api` calls in each visitor's own browser with the same rules as the server (`public/pi-core.js`), so both dashboards work and are labelled as a preview. Applications are also sent to Netlify Forms, so they reach the team. Shared data (applications visible to the whole team, jobs you publish from the dashboard) needs the Cloud Run server.

## Run locally

Needs Node.js 22 or later.

```powershell
npm install
Copy-Item .env.example .env     # then edit .env
npm test
npm run dev                     # http://localhost:8080
```

With `DB_MODE=memory` the app loads the sample data from `public/data.js` and keeps changes only until it restarts. Set `DEV_LOGIN_EMAIL` to test "Manage site" without Google (ignored in production).

For the assistant, put a Claude API key in `ANTHROPIC_API_KEY` in `.env` (create one in the Claude Console: https://platform.claude.com). Without it, the site works and the assistant says it is unavailable.

To use real Firestore locally: `gcloud auth application-default login`, set `DB_MODE=firestore` and `GOOGLE_CLOUD_PROJECT`, then `npm run seed` once to copy the sample data in (it only fills empty collections).

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: tests, builds the Docker image, pushes it to Artifact Registry and deploys it to Cloud Run. First-time setup is in the checklist below.

**GitHub repository variables** (Settings > Secrets and variables > Actions > Variables):
`GCP_PROJECT_ID`, `GCP_REGION` (e.g. `asia-south1`), `CLOUD_RUN_SERVICE` (e.g. `placement-institute`), `ARTIFACT_REPO` (e.g. `web`).

**GitHub repository secrets:**
`GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_DEPLOY_SERVICE_ACCOUNT`, `GCP_RUNTIME_SERVICE_ACCOUNT`.

**Google Secret Manager secrets** (read by Cloud Run, never stored in GitHub):
`anthropic-api-key`, `session-secret`, `google-client-id`, `team-emails`.

## First-time Google Cloud setup

Replace `PROJECT`, `REGION`, `ORG/REPO` and `PROJECT_NUMBER`.

```bash
gcloud config set project PROJECT
gcloud services enable run.googleapis.com artifactregistry.googleapis.com firestore.googleapis.com \
  secretmanager.googleapis.com iamcredentials.googleapis.com cloudbuild.googleapis.com

# Database and image registry
gcloud firestore databases create --location=REGION
gcloud artifacts repositories create web --repository-format=docker --location=REGION

# Service account the app runs as: Firestore + read secrets
gcloud iam service-accounts create pi-runtime
gcloud projects add-iam-policy-binding PROJECT --member=serviceAccount:pi-runtime@PROJECT.iam.gserviceaccount.com --role=roles/datastore.user
gcloud projects add-iam-policy-binding PROJECT --member=serviceAccount:pi-runtime@PROJECT.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor

# Service account GitHub deploys with
gcloud iam service-accounts create pi-deployer
for r in roles/run.admin roles/artifactregistry.writer; do
  gcloud projects add-iam-policy-binding PROJECT --member=serviceAccount:pi-deployer@PROJECT.iam.gserviceaccount.com --role=$r; done
gcloud iam service-accounts add-iam-policy-binding pi-runtime@PROJECT.iam.gserviceaccount.com \
  --member=serviceAccount:pi-deployer@PROJECT.iam.gserviceaccount.com --role=roles/iam.serviceAccountUser

# Let GitHub Actions in ORG/REPO sign in as pi-deployer (no key file)
gcloud iam workload-identity-pools create github --location=global
gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
  --attribute-condition="assertion.repository=='ORG/REPO'"
gcloud iam service-accounts add-iam-policy-binding pi-deployer@PROJECT.iam.gserviceaccount.com --role=roles/iam.workloadIdentityUser \
  --member=principalSet://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/ORG/REPO

# Secrets (paste each value when asked; end with Ctrl+D)
for s in anthropic-api-key session-secret google-client-id team-emails; do gcloud secrets create $s --data-file=-; done
```

Then set `GCP_WORKLOAD_IDENTITY_PROVIDER` to `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github`, `GCP_DEPLOY_SERVICE_ACCOUNT` to `pi-deployer@PROJECT.iam.gserviceaccount.com` and `GCP_RUNTIME_SERVICE_ACCOUNT` to `pi-runtime@PROJECT.iam.gserviceaccount.com`.

## Notes

- AI usage is billed to the Claude Console organization that owns the API key. `AI_RATE_LIMIT` caps requests per visitor per 10 minutes (per Cloud Run instance).
- Claude Opus 5.6 requires the organization to use 30-day data retention (not zero data retention).
- Refusal fallback is on: if the model declines a request, the API retries it on a suitable fallback model in the same call.
- Voice interview uses the browser's speech features. Speaking works in all modern browsers; the microphone works in Chrome and Edge.
- Sample companies and jobs are marked "Sample". Replace them before going public.

## Ops Bot (the team's AI operations assistant)

Open `/ops.html` (or press "Manage site", then "Open Ops Bot") and sign in with a team account.

- **Daily briefing**: open requests, new today, jobs closing within 7 days, expired jobs still listed, talent pool size.
- **Inbox triage**: every request the website assistant passed on is ranked (high/medium/low) with a ready-to-send reply. You check it and send it by email.
- **Job email to listing**: paste a job email a company sent to universities; Ops Bot fills in the listing and you publish it.
- **Talent matches**: students who join the talent pool (from "My career") are matched to open jobs. Companies only see anonymous codes such as `PI-8902E4`.
- **Chat**: ask it to draft university emails, company outreach, deadline reminders or shortlists, or to clean up expired jobs.
- **Nothing happens without approval**: it only proposes new jobs, removals, messages and "done" marks. A team member approves each one.

It runs every morning at 8:00 Pakistan time through `.github/workflows/ops-daily.yml`. That needs the repository variable `APP_URL`, plus the secret `OPS_CRON_KEY` with the same value set on the server. It also runs on its own when a team member opens the console and the last run is over 12 hours old.

Counts, deadlines and matching work without AI. Triage, drafts, reading job emails and chat need `ANTHROPIC_API_KEY` on the server.

## Public tools added for students

- **Fake job checker** (Jobs page): flags fee requests, CNIC or bank requests, "no interview" promises and similar warning signs. It runs in the browser, so it also works on the static Netlify site.
- **Apply kit** on every job: a fit check, a tailored cover letter and likely interview questions, made by the assistant.
- **Share** on every job: the phone's share sheet, or copies the job text.
- **Talent pool** on "My career": students opt in with consent and can leave at any time, which deletes their details.
