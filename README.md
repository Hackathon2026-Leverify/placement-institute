# Placement Institute: website + AI career copilot

The career readiness and placement website, with the same design and features as the Claude artifact, packaged as one Node.js app for **Google Cloud Run**.

| Part | What it uses |
|---|---|
| Website | `public/`: the original pages, motion design, assistant and career copilot |
| Server | Node.js 22 + Express 5 (`server.js`): serves the site and the API |
| Database | **Firestore** (Native mode). Chosen over Cloud SQL because the data is small JSON documents, it needs no server, has a free tier and scales to zero with Cloud Run |
| Team login | Google sign-in (Google Identity Services). Only emails in `TEAM_EMAILS` (or the `TEAM_DOMAIN`) can manage the site |
| AI assistant | Claude API (`claude-opus-5-6`) through `/api/ai`. The key stays on the server; each visitor is rate limited |
| Secrets | Env vars locally (`.env`), Google Secret Manager on Cloud Run |

`public/claude-shim.js` gives the website the same `window.claude.use(...)` features it had as an artifact (database, user id, AI, voice, downloads), now backed by this server and the browser's built-in speech features. That is why the original page code is almost unchanged.

## API

| Method and path | Who | Purpose |
|---|---|---|
| `GET /api/content` | everyone | Companies, jobs, stories, contact details |
| `GET /api/{companies,jobs,stories}` | everyone | One list |
| `PUT /api/{companies,jobs,stories}/:id` | team | Create or update |
| `DELETE /api/{companies,jobs,stories}/:id` | team | Remove |
| `PUT /api/site/contact` | team | WhatsApp number and email |
| `GET/PUT /api/site/inbox` | team | Done/archived state of handed-over requests |
| `GET /api/requests` | team | Requests the assistant handed to the team |
| `GET/PUT /api/me/requests` | visitor | The visitor's own handover requests |
| `GET/PUT/DELETE /api/me/profile` | visitor | The visitor's private career profile |
| `POST /api/ai` | visitor | One Claude step for the assistant (rate limited) |
| `GET /api/auth/config`, `GET /api/auth/me`, `POST /api/auth/google`, `POST /api/auth/logout` | | Team sign-in |

"Visitor" endpoints are keyed by an anonymous random id kept in the visitor's browser (header `X-Visitor-Id`). Reading the public site and talking to the assistant need no login, so the public can use them; every endpoint that changes site content, or reads the team inbox, requires team sign-in.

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
