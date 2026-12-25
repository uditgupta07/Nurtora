# Nurtora

**Growing together, one day at a time.**

Nurtora is an India-first parenting companion. This repository contains an interactive, local demonstration for adult caregivers. The most complete path covers ages 6–12 months. Use fictional details only. The recipes, health content and translations await independent professional review. The app cannot provide medical care.

## Temporary invitation demo

The [Render Blueprint](render.yaml) runs a single Free Docker service with a generated access code. Follow [setup, verification and shutdown](docs/DEPLOYMENT.md#temporary-render-demo). Only the invitation screen and minimal health check are public. Use fictional details only. Each sign-in starts a fresh family. Samples can disappear on restart, redeploy or idle spin-down. No real accounts, uploads, remote AI or operator console are enabled in this mode. The local app retains its existing features.

## Open this Windows workspace

Double-click **[Start Nurtora.cmd](Start%20Nurtora.cmd)**. The packaged preview includes the web build. For a new source checkout, build the client and install Python dependencies using the portable setup below. Keep the terminal open. If the tab doesn't open automatically, visit [the dashboard](http://127.0.0.1:8000/). Stop the server with Ctrl+C. It binds to this computer only.

The first visit sets up an isolated fictional family. Return in the same browser to keep the session. **Demo → Sign in or create account** ends that demo session. Choose **Create account** for a separate persisted workspace. The local inbox shows a verification code on screen. No email or payment is sent in default mode. Treat the demo database as disposable.

## Five-minute walkthrough

1. Start on Home with Ananya and eight-month-old Mira. Tap **What can I do now?** or turn on **Low energy day**. Choose **Suggest a routine** to fill gaps around saved plans, or **Build my own** to start with the existing day. Choose an item to edit, swap times with the arrows and save. Open a task to skip it, or use its checkmark to complete it. Family shows outstanding tasks and appointments.
2. Open **Sleep**. Start a timer or enter a finished nap. Check the live timer in Family. End it after a minute to log the duration.
3. Edit a child’s profile to choose breast milk, formula, both or neither. Home and Nutrition show flexible milk options for parents. Logs are optional and shared with people who have feeding access. In Nutrition, open **Feeding basics** or try swapping lunch. Routine meal links only display eligible published recipes. The unreviewed demo catalogue leaves a family-plan placeholder. Try a pantry search with rice and moong dal. For a fictional five-year-old, save chawal, gajar and dahi to prioritise carrot dahi rice. Change the diet to vegan to exclude dairy. Toggle **Budget-friendly** in the planner or Settings to limit ideas and weekly groceries to the lower household cost band. Flexible restores eligible saved choices.
4. In Development, open an activity, log playtime and inspect the report. In Calendar, copy the routine to an empty date or download upcoming plans.
5. Ask Nora “What can we play today?” Then check the claim “Honey is safe for babies” in Myth checker. Look at the linked evidence and family explanation before choosing to share.
6. Invite a caregiver from Family. By default the page shares only the selected child. Select any group of siblings or explicitly include all current and future children. Choose which care categories to share. The owner can cancel an unused code under **Pending invitations** using the reference shown when it was generated. Use another browser profile with a separate test account to redeem the code. Find **Edit access** beside an accepted caregiver or viewer to change the children or categories shared, then revoke access from the owner account.
7. Open Health, enter a measurement and inspect the chart. Save a fictional sample in **Documents**. Try Print / PDF for a visit summary, then download the separate document folder. See the [Health walkthrough and key recovery notes](docs/HEALTH.md).
8. In Settings, edit the selected child's profile and your relationship. Parents can opt into Learning Videos from age two. There are no reviewed links yet. Try the off-screen activities instead. Account options include Nora's language, accessibility, units, budget, reminders, export and account deletion. On a phone the top-left menu holds secondary pages. The five main tabs stay at the bottom.

## Portable setup

For a fresh Git clone, see [SETUP.md](SETUP.md). The [project context](PROJECT_CONTEXT.md) and [development workflow](AGENTS.md) explain how to continue work and synchronize the private repository.

Use Python 3.12 and Node 24 with npm. If the archive includes `web/out`, the frontend build commands are optional for a first preview. From the project directory in PowerShell run the following.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Set-Location web
npm ci
npm run build
Set-Location ..
.\.venv\Scripts\python.exe launch.py
```

On macOS or Linux use `python3.12 -m venv .venv` and `.venv/bin/python`. The API runs independently with `python -m uvicorn server.app:app --host 127.0.0.1 --port 8000 --no-access-log`. For frontend changes keep it running and use `npm run dev` in web. Open [Next development mode](http://127.0.0.1:3000) and rebuild before using the launcher again. Use the same hostname for the whole session.

In Calendar, add an appointment and choose an optional reminder. Notices use India time while Nurtora is open. Editing the time moves the reminder. Cancelling preserves the history entry. In Reports, select dates and a metric to see the underlying logs.

For a simulated booking, request a sample time under Experts. Use the local admin console's **Demo bookings** tab to accept, decline or propose a different time. The parent must confirm a proposal under Experts. Confirmed slots appear in upcoming calendar exports and can trigger in-app reminders. Hosted demos have no operator console.

The SQLite database and local admin key are created under `.local/`. Open the separate [admin console](http://127.0.0.1:8000/api/admin) and use the contents of `.local/admin-token` on this computer. Keep this credential private. See [API documentation](docs/API.md) and [interactive endpoints](http://127.0.0.1:8000/api/docs). The **Recipes** tab manages exact recipe versions. See the [review and withdrawal guide](docs/REVIEW.md) before changing the catalogue. Free-text editorial drafts stay separate from planner content.

## Verify

Run from the project root with the Python environment activated. Use a new private test database and default local services. Browser checks create synthetic families and delete the temporary registration they create.

```powershell
python -m unittest discover -v
Set-Location web
npm test
npm run build
```

Start the server in another terminal. For the optional browser suite install Playwright locally in web with `npm install --no-save --package-lock=false playwright`, run `npx playwright install chromium --only-shell`, then run `node tests/browser.cjs` followed by `node tests/family.cjs`, `node tests/onboarding.cjs`, `node tests/feeding.cjs`, `node tests/reminders.cjs`, `node tests/settings.cjs`, `node tests/routines.cjs`, `node tests/health.cjs` and `node tests/usability.cjs`. Set NURTORA_TEST_URL only for a different loopback port. For the two-tab conflict check, start a disposable local instance with a temporary NURTORA_ADMIN_TOKEN and run `node tests/conflicts.cjs` from web with that same environment. Never use a real operator credential. This workspace already has a separate test runtime in the parent work directory.

## Integrations and scope

- Nora uses local retrieval, authored answers, deterministic boundaries and source links. Optional Gemini or OpenAI play selection requires server configuration, an admin flag and provider-specific parent consent. See [offline retrieval tests and future Gemini setup](docs/AI-SAFETY.md#optional-gemini-integration). It cannot generate free-form medical answers.
- In Nutrition, choose **Check a food label**. On HTTPS or localhost, allow the camera or select a JPEG, PNG or WebP sample up to 10 MB. Compare the English transcription with the package, including any separate allergy statements. Edit the text, confirm the full list and optionally enter added sugar and sodium per 100 g of solid food. The checker quotes potential matches and keeps possible cross-contact separate. No image or transcription is saved.
- In **What’s in my kitchen?**, choose loose produce (apples, carrots, bananas) or printed English names. Review the guesses, correct them and confirm before viewing recipe matches. Saving the selected inventory is optional. The first build requires network access to fetch about 20 MB of pinned model assets. Recognition runs locally.
- Google Identity Services is hidden unless configured. SMTP is optional. Apple sign-in, phone codes, and push delivery remain open.
- Expert bookings and subscription changes are persistent simulations. They do not reserve a real professional, start video or collect money.
- The browser stores public offline content only. Care records require the local server. The SQLite file is unencrypted overall. Health document copies and their labels use a separate encryption key. The default is `.local/nurtora.sqlite.documents.key`. Preserve it separately from backups. Downloads are unencrypted. Do not expose this build to the internet or use it with real child data.

## Project map

- [Phase report and next work](PROGRESS.md) · [Feature tracker](docs/TRACKER.md)
- [Product requirements and roadmap](docs/PRODUCT.md) · [Design system](docs/DESIGN.md) · [Original illustrations and generation prompts](docs/ART.md)
- [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) · [Configuration example](.env.example)
- [AI safety evaluation](docs/AI-SAFETY.md) · [Content and references](docs/CONTENT.md) · [Commercial simulations](docs/COMMERCIAL.md)
- [Security and privacy](docs/SECURITY.md) · [Deployment, costs and recovery](docs/DEPLOYMENT.md)
- [Desktop preview](docs/dashboard.png) · [Phone preview](docs/mobile.png) · [Recipe release workflow](docs/REVIEW.md)
- [Web source](web/) · [Server source](server/) · [SQL migrations](server/migrations/) · [Browser checks](web/tests/browser.cjs)
