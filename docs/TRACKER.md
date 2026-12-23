# Nurtora feature tracker

Use this alongside [the phase log](../PROGRESS.md). Section numbers match the founder’s brief. The unit of status is the capability named in each row. Similar items share a row when their status and evidence are the same. Local demos are scoped explicitly. Only synthetic profiles belong in this build.

| Status | Interpretation |
| --- | --- |
| Tested | The stated scope has a regression check or recorded hands-on verification. Coverage is specific to that path. |
| Implemented | Source code exists for the local scope. End-to-end verification is still due. |
| In progress | Part of the workflow exists. The last column identifies the gap. |
| Requires external configuration | The adapter or device feature needs credentials, infrastructure or compatible hardware. |
| Requires professional review | Qualified review of the content, safety, privacy or operational process is pending. |
| Planned | No working implementation of this part yet. |

## 1–3 · Audience, positioning and experience

| Capability | Status | Evidence or next step |
| --- | --- | --- |
| Nurtora name, tagline, original mark, application icons and family illustrations | Implemented | See [asset notes](ART.md), app metadata and public assets. |
| India-first family workspace, English interface, rupees and India time | Implemented | Domestic demo with configurable region. No automatic international adaptation. |
| Age calculation and profiles from birth through adolescence | Implemented | Birth date drives eligibility. Supports newborn–6 months, 6–12 months, 1–2, 2–3, 3–5, 5–8, 8–12 and 12–18 years with overlapping activity ranges. |
| Full guidance for every stage, country and family arrangement | In progress | 6–12 months has the widest coverage. Broaden nutrition, language, time zones, age-specific safety and regional support. |
| Calm design, typography, rounded panels, spacing, responsive layout, animations and large tap controls | In progress | Shared UI components and fonts. Complete responsive, contrast and one-handed usability checks. |
| Light and dark themes, larger text and reduced motion | Implemented | Settings persist preferences. Device accessibility audit remains open. |
| Supportive, noncompetitive guidance and low notification load | Implemented | Descriptive logs, optional activities and in-app reminders. No IQ ratings, public rankings or streak pressure. |

## 4–6 · Accounts, onboarding, navigation and dashboard

| Capability | Status | Evidence or next step |
| --- | --- | --- |
| Email registration, verification, sign-in, session expiry, reset, logout, account deletion, data export | Tested | Local account flow in [API tests](../server/test_api.py). Local mail delivery is for development. |
| Delivery of real verification and reset codes | Requires external configuration | SMTP credentials, sender and delivery tests. |
| Google sign-in | Requires external configuration | Google client ID and approved origin required. Nonce binding, replay rejection and email collisions tested with a simulated verifier. |
| Apple sign-in and phone verification | Planned | Provider bindings, service credentials and abuse controls pending. |
| Consent journal, parental declaration, AI history and provider controls | Implemented | User preferences and consent events. Independent guardian assurance remains open. |
| Verifiable parent identity, valid child processing permissions and consent withdrawal lifecycle | Requires professional review | Design and validate evidence, revocation and retention with counsel. |
| Progressive parent setup and optional fields | Implemented | Preferred name, language, country, region, time, budget, support structure, goals and parenting preferences. Diet is on the child profile. |
| Child details, multiple profiles and editing | Tested | API coverage of child profiles and validation. UI supports nickname, date of birth, diet, allergies, foods, restrictions, sleep, skills, interests, languages, emergency contact and parent notes. Growth is recorded separately. |
| Multiple authorized adults, roles, access expiry and revocation | Tested | Membership, permission and cross-family tests. Additional UI and multi-device scenarios remain. |
| Home, Nutrition, Development, Ask AI and Family | Tested | Browser workflow across all five phone tabs and the desktop rail. Continue testing different roles on real devices. |
| Health, Learning, Advice, Reports, Calendar, Notifications, Settings, Subscription and Experts | Tested | Browser navigation and page-width checks. Workflow coverage listed in the phase report. |
| Greeting, current age, today’s routine, meal and activity picks, sleep totals, reminders and appointments | Implemented | [Home](../web/home.jsx) reads the selected child, logs and profile. Example plans require explicit adoption. Home, the bell and Notifications count pending overdue reminders. [Family tests](../web/tests/family.cjs) cover reload, completion, restricted access and child switches. |
| Daily tip, recommended learning, quick Nora access, weekly summary and safety link | Implemented | Tips rotate. Learning opens the age-filtered library. |
| Adaptive day planning and Low Energy Day | Tested | Linked meals, swaps, new restrictions, two-item focus, atomic plan adoption and calendar copying. |
| Quick log for feed, sleep, diaper, activity, mood, growth and notes | Implemented | Shared form and per-child history records. |

## 7–8 · Nora and safety

| Capability | Status | Evidence or next step |
| --- | --- | --- |
| Deterministic local answers in English, Hindi and Hinglish | Tested | [Nora tests](../server/test_nora.py) check selected inputs and translations. No independent language review. |
| Offline multilingual routing | Tested | [Evaluation](AI-SAFETY.md) covers 30 development and 24 held-out prompts. Independent labels and claim review remain open. |
| Age, preferences, allergy, activity history, memory and recent-topic personalization | Tested | Cases cover age boundaries, interests, recent activity, follow-ups and opted-in notes. |
| Sleep routines, first-food guidance, developmental play, basic discipline, stress, recent care counts and myth checks | Implemented | Limited set of authored answers with age filters. Play planning includes safe household activity ideas. |
| Complete meal, learning, behaviour, emotional development, daily schedule and product or toy conversations | In progress | App libraries provide structured activities and meal examples. Broader conversation and product analysis remain open. |
| Quick, detailed, scientific, simple and family answer styles | Tested | Controlled formatting and optional details. Scientific mode identifies public guidance. New evidence synthesis remains open. |
| Direct response, explanation, actions, cautions, rationale, sources and professional boundaries | In progress | Included according to topic. Validate every template and language against a clinical rubric. |
| Searchable history, saved answers, feedback, deletion and editable memories | Implemented | Private message and note records. API checks include ownership, feedback and deletion. Two-tab checks cover conflicting bookmark and feedback edits and the saved filter. |
| Browser dictation and spoken replies | Requires external configuration | Compatible browser, mic permission and voices. Browser speech providers may process audio or text. |
| Regional-language extension, image and document understanding | Planned | More localization resources, secure ingestion and media safety evaluation required. |
| Local retrieval, deterministic risk checks, constrained generation and registry citations | Tested | Keyword retrieval and authored passages. See [AI safety](AI-SAFETY.md) for tested boundaries and misses. No unrestricted model advice. |
| Optional OpenAI adapter, model selection and successful token counts | Requires external configuration | Structured play selection only. Server credentials, feature flag and explicit parent opt-in. Provider tests use simulated responses. |
| Versioned knowledge ingestion and citation validation | Tested | Authored cards split into translated sections, with age filters, publisher checks and versioned evidence IDs. No arbitrary uploads or automatic publication. |
| Gemini generation and semantic play ranking | Tested | Mocked SDK transport, cosine ranking, generation-only mode, restricted outputs, separate consent, role checks, retry limits, 429 cooldown and local fallback. [Setup and limitations](AI-SAFETY.md#optional-gemini-integration). |
| Live Gemini, independent factual validation and production monitoring | Requires external configuration | No real provider calls. Evaluate model quality, multilingual relevance, privacy and costs after authorization. Local overview counts retained answers only. Professional evidence review remains pending. |
| Source provenance, dates, age range, country and approval state | Implemented | Versioned Nora registry with unknown dates left blank. Extend uniform metadata to every other catalogue. |
| Clinical limits on diagnoses, doses, diets, intelligence promises and unsafe suggestions | Tested | Representative risk and abstention fixtures. Free emergency links independent of plan. |
| Prompt injection containment and content separation | Tested | Selected abuse cases. No raw model text or chat attachments enter the answer. Future upload processing requires separate controls. |
| Qualified evidence, emergency guidance, translations, meal and safety approval | Requires professional review | No published Nurtora content has received independent clinical approval. |
| Administrative review decisions and history | Tested | Separate reviewer credential gate. Exact recipe editions can be published and withdrawn separately. Other content changes require code updates. |

## 9–13 · Nutrition, development, learning, advice and claims

| Capability | Status | Evidence or next step |
| --- | --- | --- |
| Daily suggestions, week planning, month navigation, swapping, favourites and logging consumption | Implemented | [Nutrition planner](../web/library.jsx) provides a sample 6–12 month catalogue with dated selections. |
| Indian recipes, preparation instructions, time estimates, age checks, family-meal adaptation and education | Implemented | Includes khichdi and palak dal examples, feeding readiness and safety guidance. Broader regional coverage remains open. |
| Vegetarian, non-vegetarian and vegan choices, known allergy filtering and restrictions | Implemented | Conservative dictionary and age filters. Unknown restrictions pause suggestions. No safety guarantee. |
| Budget, seasonality and substitutions | In progress | Budget setting omits a higher-cost example. Add local pricing, seasonal availability and reviewed ingredient-level substitutions. |
| Weekly grocery generation, check-off, inventory, introduction diary and food preference tracking | Implemented | Per-child shopping and taste records. No stock depletion or household procurement automation. |
| Kitchen text input, ingredient recognition, confirmation, matching and missing ingredients | Implemented | Matches the current server catalogue after local age, diet and allergy filters. |
| Spoken pantry input | Requires external configuration | Supported speech recognition and permission. |
| Food label scanner and concerns | In progress | Pasted label keyword checks only. Ingredient education, camera capture, optical recognition and pantry photo confirmation remain open. |
| Recipe submission, sign-off, publication and withdrawal | Tested | Exact versions, separate approval, withdrawal, stale-link rejection and published-only configuration tested with synthetic data. |
| Validated infant recipes, replacements, dietary restrictions and label guidance | Requires professional review | Keep examples synthetic until dietitian and pediatric review. No clinical diets or invented nutrient quantities. |
| Ten developmental domains | Implemented | Cognitive, physical, language, emotional, social, creative, fine motor, gross motor, problem-solving and independence. |
| Daily play ideas and instructions | Implemented | Age, duration, materials, difficulty, steps, purpose, adult participation, safety notes, alternatives, completion and feedback. |
| Memory, recognition, language, rhythm, storytelling, sensory and movement activities | Implemented | Screen-free, household examples. Add wider sensory and memory-game coverage. |
| Logic, creativity, real-world missions, emotions, social play and science | Implemented | Examples include shopping, listening, feelings and paper experiments. |
| Demonstration videos and parent training video library | Planned | Curate, license and review optional age-appropriate videos. |
| Fifteen learning categories | Implemented | Language, maths, science, nature, space, music, creativity, communication, feelings, logic, general knowledge, finance, digital literacy, personal safety and practical skills. |
| Interactive lessons, print worksheets, parent-guided activities, games and quizzes | Implemented | Guided text, prompt reveal and print layout with English and Hindi versions. |
| Personalized learning path and progress | Implemented | Eligibility, interests and completed lessons influence the next idea. |
| Audio stories | Requires external configuration | Device speech synthesis where supported. |
| Screen-free infant guidance, age-specific screen limits, no autoplay or endless feed | Implemented | Finite library for adult-guided use. Independent specialist validation pending. |
| Discipline, tantrums, emotional regulation, confidence, curiosity and aggression | Implemented | Searchable advice with examples, possible effects, actions, cautions, sample words and references. |
| Communication, independence, boundaries, siblings, screens and school pressure | Implemented | Age-aware advice topics in the same library. |
| Parental anger, bullying, body safety, teen communication and online safety | Implemented | Short guides with reference links. Safeguarding review required. |
| Enter a situation, compare responses and explore possible outcomes | Implemented | Local guided rehearsal with fixed options and a handoff to Nora. |
| Free-form AI role-play and realistic back-and-forth family practice | Planned | Extend beyond the scripted demonstration with tested safety controls. |
| Traditional beliefs, relatives’ advice, social posts, product claims, article or video transcript excerpts | In progress | Short pasted text accepted. Narrow claim library can abstain. No independent web investigation. |
| Supported, partially supported, unsupported, potentially harmful and insufficient evidence | Tested | Example classifications and ambiguity checks with references where matched. |
| Respectful family explanation, share preview, WhatsApp and device share sheet | Implemented | User must explicitly choose an action. Device sharing and regional language quality need verification. |
| Screenshots, article extraction, video ingestion and transcription | Planned | Require privacy controls, safe media pipelines and claim segmentation. |

## 14–19 · Health, daily life, family, wellbeing and reporting

| Capability | Status | Evidence or next step |
| --- | --- | --- |
| Growth recording, allergies, health notes, observation journal and doctor questions | Tested | [Visit checks](../web/tests/visits.cjs) cover health search, date validation, failed saves, concurrent edit review, scoped printing and sibling isolation. Profile notes and observations remain parent-only. |
| Growth charts, vaccination, dental and vision reminders, appointment calendar and health summary | Tested | [Health](HEALTH.md) plots actual family measurements, links the relevant WHO references, schedules manual check-ups and prints a role-scoped summary. No automated clinical interpretation. |
| Validated vaccination schedules and medical reference interpretation | Requires professional review | Verify country-specific sources, ages, catch-up guidance and revision processes before automation. |
| Secure health document vault | In progress | Encrypted local copies for fictional data, role checks, bounded image and PDF conversion, export, deletion and snapshot restore tested. Production isolation, key management, malware scanning and retention remain open. |
| Emergency contacts | Tested | Caregiver disclosure requires opt-in, viewers cannot see it. India emergency help remains available to everyone. |
| Live nap timer and caregiver handover | Tested | One per child, refresh persistence, cross-role completion, duplicate rejection, visible in Family and Home. |
| In-app reminder and appointment synchronization | Tested | [Browser tests](../web/tests/reminders.cjs) cover India midnight, explicit dates, reconnect, check-ups, simultaneous completion and delayed reads. [API tests](../server/test_api.py) cover duplicate submissions, competing edits, isolation and persistence. Visible clients poll every 30 seconds when idle. No background delivery guarantee. |
| Sleep, naps, feeds, diapers, bedtime routines, planning and reminder history | Implemented | Timed records and editable routines. No imposed sleep targets. |
| Calendar integration, sleep pattern visualization and caregiver synchronization | In progress | ICS download, day charts, atomic repeat, duplicate timer prevention and stale record checks tested. Full two-way calendar sync remains open. |
| Mothers, fathers, grandparents, guardians, babysitters and authorized caregivers | Implemented | Use owner, parent, caregiver or viewer permissions. Family relationships can be noted separately. |
| Family calendar, task assignment, handovers, announcements, shared updates and appointment coordination | In progress | Shared records and handover are available. Broader assignment and coordination workflows remain in progress. |
| Family handover | Tested | [Two-session checks](../web/tests/handover.cjs) cover mobile and desktop edits, offline retry, conflicts, refresh and switching. [API tests](../server/test_api.py) cover concurrent writes, permissions, exports and restart. One current note per child under Schedule & handover. No version history or background delivery. |
| Family preferences, disagreement resolution and emergency sharing | In progress | Preferences and family-language explanations exist. Dedicated negotiation and scoped emergency delegation are open. |
| Expiring permissions and revocation | Tested | Child-specific caregiver and viewer grants, five independently selectable shared categories, accepted-access editing, cross-sibling isolation, expiry, profile deletion and revocation. Fixed sibling selections, pending invitation cancellation and stale revocation protection are tested. See note permissions below. |
| Concurrent edits and stale reads | Tested | Restoring previous values cannot revive stale profile or timeline revisions. Two tabs verify Nora deletion conflicts. A delayed refresh cannot redisplay a withdrawn note, and removing a child closes the open entry on mobile. |
| Owner control of individual notes | Tested | Create and edit with parents only, selected eligible caregivers or viewers, or all Daily care readers. API and browser tests cover scoped reads, handover, history, reports, exports, Nora exclusion, stale writes and withdrawal. Other record kinds retain their existing rules. |
| Parent check-in, burnout education, stress resources and emotional support | In progress | Private wellbeing record, stress guidance and public resource links. Verify a full wellbeing path. |
| Work-life planning, responsibilities, personal time, partner communication and referral pathways | In progress | Tasks, reminders and example conversations. Add local verified referral resources and dedicated planning tools. |
| Daily, weekly and monthly reports for sleep, routines, nutrition variety, feeds and activities | In progress | Dashboard summaries and logged data. Verify dated reports and metric accuracy. |
| Learning, growth, expense and professional summaries | In progress | Growth chart, dated measurement list and role-scoped visit PDF tested. Other reports include basic counts. Additional professional report formats remain open. |
| Interactive charts, filters, historical comparisons, personalization and PDF exports | In progress | Verify chart selection, print-to-PDF layout and comparisons against seeded and empty histories. |

### 17 · Additional intelligent features

| Brief item | Status | Scope or next action |
| --- | --- | --- |
| 1. What should I do right now? | Tested | Home offers the next relevant open task based on assignee and time or a short play idea with its rationale. |
| 2. Advice disagreement helper | In progress | Family phrasing exists. Add side-by-side reasoning and consensus choices. |
| 3. Personalized parenting preferences | Implemented | Preferences saved under the account. |
| 4. Caregiver handover | Tested | Nora recent activity counts with scope caveat. |
| 5. Doctor question organizer | Implemented | Observation form and appointment notes. |
| 6. Social media verification | In progress | Text checks only. |
| 7–10. Safety walkthrough, travel, daycare and return-to-work planners | Planned | Add editable and shareable checklists. |
| 11. New sibling preparation | In progress | Sibling advice guide. Expand into a preparation plan. |
| 12. Parent and child conversation practice | Implemented | Local choice-based exercise. |
| 13–15. Real-world missions, bilingual support and screen transitions | Implemented | Guided games, Hindi and English stories, advice scenarios. |
| 16–17. Accessibility settings and Low Energy Day | Implemented | User-controlled display, motion and reduced daily plan. |
| 18. Expense planner | In progress | Expense records exist. Add forecasts and budget tracking. |
| 19. Toy rotation and reuse | Planned | Inventory, lending and rotation dates. |
| 20. Why this recommendation? | In progress | Activity purposes and Nora explanations. Add explicit selection factors to each recommendation. |
| 21. Personalized bedtime story generation | In progress | Short fixed stories. Add safe customized narration. |
| 22–23. Family memory and milestone journals | In progress | Timeline kinds exist. Verify entry creation and review flows. |
| 24. Toy recommendations | In progress | Age-filtered play materials. Product evaluation is open. |
| 25. Grocery and household inventory | In progress | Food inventory and weekly list. Broaden beyond pantry ingredients. |
| 26–28. Habit reflection, family planning and weekend recommendations | In progress | Check-ins, assigned tasks and dated activities. Add dedicated reflection and weekend suggestions. |
| 29. Offline content | Tested | [Offline browser checks](../web/tests/offline.cjs) cover retry after startup failure, stale data, failed saves, session expiry and offline reload. Only three public images and fallback HTML were cached. |
| Quick-action retries | Tested | [First tastes browser test](../web/tests/quick.cjs), [shared save tests](../web/tests/quick.test.mjs) and API tests cover lost and delayed responses, same-tab reload, cancellation, rate-limited retries, scope and independent submissions. Exact matching creates only. No offline queue or stored drafts. |
| Timeline entry retries | Tested | [API checks](../server/test_api.py) and browser tests cover lost confirmation, one create per form, changed inputs, cross-family denial and deleted records. Drafts last only while the form stays open. |
| 30. Searchable knowledge library | Implemented | Advice and learning search, plus private history search. |

## 20–22 · Commercial platform and administration

| Capability | Status | Evidence or next step |
| --- | --- | --- |
| Profiles for all six expert disciplines | Implemented | Fictional pediatrician, dietitian, psychologist, development, education and speech roles. |
| Availability, booking, rescheduling, cancellation, consultation history and feedback | Implemented | Local simulation saved to the calendar. No professional contacted. |
| Credential verification, real scheduling, secure messaging, video and consultation payments | Planned | Licensed directory, secure collaboration, payment and operational governance required. |
| Configurable Free, ₹199 Premium and ₹399 Family plan previews, monthly and annual cycles | Implemented | Build-time price settings. All demo capabilities stay accessible. |
| Basic versus extended AI usage, meal planning, activities, learning, reports and multi-family entitlements | Planned | Enforce server-side tier permissions after billing and care-access review. Keep emergency resources free. |
| Demo trial, coupon, subscription changes, expiry and cancellation | Tested | Owner and operator conflict checks, draft recovery, trial and history coverage. Coupon and plan changes are synthetic. |
| Actual payments, billing history, refunds, reconciliation, mobile-store billing | Planned | Integrate verified provider events and receipts. Local plan history records no payments. |
| Separate admin console, account access, plan changes, feature flags and audit trail | Tested | Server console and API checks. Browser-level and operational access audits remain open. |
| Recipe, activity, parenting, AI knowledge, health and source review queue | Tested | Drafts, decision history and separate reviewer credential. No automatic publication or credential verification. |
| AI feedback, incident management and application counts | Implemented | Limited metadata queue and triage states. Expand privacy-preserving operational analytics. |
| Administrator and reviewer access permissions | In progress | Separate secrets. Add individual admin accounts, strong authentication and finer roles. |
| Revenue analytics, expert verification, notification campaigns and broader content publishing | Planned | Add after verified commerce, reviewer and notification services exist. |

## 23–26 · Engineering, privacy, infrastructure and accessibility

| Capability | Status | Evidence or next step |
| --- | --- | --- |
| Responsive Next.js PWA and FastAPI REST backend | Implemented | Browser fallback chosen because Flutter tooling is unavailable. Local Python and Node dependencies. |
| Flutter, Dart, Riverpod, GoRouter and native releases | Planned | Reuse the API contract after the web milestone. |
| Separate web admin surface | Implemented | Served by the API with local HTML, CSS and JavaScript. No separate Next.js admin deployment. |
| SQLite migrations, relationships, validation, indexes and family isolation | Tested | API persistence and access regression cases. Application-enforced authorization. |
| Users, families, membership, role permissions, profiles, consents, diet and allergies | Implemented | Accounts, memberships and allergies are relational. Preferences and profile detail use JSON. |
| Recipes, ingredients, development activities, lessons, source references and expert profiles | In progress | Recipe snapshots and decisions persist in SQLite. Other catalogues are still authored in source. |
| Meal plans, feed, sleep, development, growth, vaccination, observations, appointments, expenses, AI memory and learning history | Implemented | Child-scoped typed records and validated metadata. No separate normalized table per subtype. |
| AI messages, feedback, content reviews, subscriptions and audit history | Implemented | Message rows include feedback. Reviews and subscription events have history tables. |
| Conversation entities, notifications, reports, knowledge documents and payments | In progress | History, derived views and static content cover part of the scope. Add formal threads, delivery state, reviewed documents, payment ledger and production report model. |
| PostgreSQL, Supabase, pgvector, RLS and production migration tests | Planned | Migrate from SQLite and test database policies with real constrained roles. |
| Rate limits, input validation, session management, host and origin checks, family boundaries | Tested | Representative API cases. See server tests. Independent security testing pending. |
| Data minimization, export, consent events, AI memory removal, account deletion and demo retention | Implemented | Explicit cleanup tool for inactive demos. Define production retention, backup erasure and audit exceptions. |
| Local encrypted backup and recovery | Tested | Wrong key, refusal to overwrite and restore without old sessions covered in server/test_backup.py. |
| Encryption in transit and at rest, secrets and production recovery | In progress | Local server, optional secure cookie flag and server-side environment variables. Managed encryption, key rotation and production restore drills remain open. |
| Secure uploads, object storage, durable jobs, push notifications and distributed limits | In progress | Local synthetic health scans only. Hosted object storage, queueing, push and shared rate limits remain open. |
| No advertising or model-training use of child records | Implemented | No ad integration or local training pipeline. Confirm processor terms before enabling external requests. |
| DPDP and international privacy review, child safety, clinical review and security assessment | Requires professional review | Independent legal, privacy, clinical and security sign-off before handling real data. |
| Low data use, startup, image optimization, efficient queries and battery use | In progress | WebP, static export, indexed SQLite and visibility-aware polling. Benchmark low-end Android, slow networks and large histories. |
| Screen readers, tap targets, adjustable type, speech and regional language support | In progress | Labels, dialogs, larger text, assisted speech and selected translations. Audit keyboard order, contrast, touch and full accessibility. |
| Voice navigation and complete regional-language UI | Planned | Dictation covers questions and ingredients. Add navigation commands and translated interface resources. |

## 27–30 · Delivery gates

| Workstream | Status | Evidence or next step |
| --- | --- | --- |
| Phase 1 local investor MVP | Tested | Production web build, local API and synthetic walkthrough verified. Clinical and external service gates remain open. |
| Phase 2 everyday care | In progress | Calendar, shared timer, reports, manual reminders, observations, growth history and local encrypted copies verified. See PROGRESS.md for remaining health and sharing work. |
| Phase 3 personalization | In progress | Local memory, activity selection, language variants and guided rehearsal. Further media and dialogue support remain open. |
| Phase 4 commercial platform | In progress | Fictional bookings, plan changes and administrative review. No financial or care service is live. |
| Phase 5 production preparation | In progress | Local regression checks and safety evaluation. Full security, performance, accessibility, privacy, monitoring and recovery exercises remain. |
| Modular source, error handling, loading, empty and offline states, synthetic data, real persistence and local alternatives | Implemented | Inspect interface states at desktop and phone sizes, including failed saves and unsupported integrations. |
| Automated tests, run verification, UX inspection and fixes | Tested | 37 automated checks plus Chromium browser walkthrough and supplemental QA. |
| README, product requirements, architecture, API, database, design system, deployment, privacy, costs and release documents | Implemented | Linked in the README with verification notes in PROGRESS.md. |
| Environment sample, Docker and CI | In progress | Confirm actual configuration files and run container and hosted CI checks before release. |
| Progress continuity, next actions and phase reporting | Implemented | [PROGRESS.md](../PROGRESS.md), this tracker and [AI safety evaluation](AI-SAFETY.md). |
