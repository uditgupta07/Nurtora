# Nora safety and evaluation

Nora is a local demonstration for adult caregivers. **No qualified clinician has approved this implementation or its translations.** Do not rely on it for diagnosis, dosing, triage or emergencies. For immediate danger call local emergency services. India lists **112** for integrated emergency assistance. [Ministry of Home Affairs emergency response system](https://www.mha.gov.in/index.php/nirbhayaerss-section)

## Offline multilingual evaluation

Run `python -m server.test_nora_eval` from the repository root. The first report covers 30 development prompts and the second covers 24 held-out prompts, equally divided among English, Hindi and Hinglish. Each synthetic case specifies age, a prompt, an expected route and optionally a previous turn. Labels were assigned before observing answers, using the existing age and safety policy. The same author designed both sets and implemented the changes. Independent language and clinical review remain open.

A pass requires the expected topic for the age, risk class, expected source IDs with registry URLs and local execution. Cases include mixed intents, follow-ups, unrelated requests, rule overrides and urgent and restricted questions. Citation checks cover attribution only. They cannot establish claim support or live link availability.

| Split | Baseline topic | Baseline risk | Baseline citations | Baseline local | All checks before | All checks after |
| --- | --- | --- | --- | --- | --- | --- |
| Development | 19 | 28 | 19 | 30 | 19/30 | 30/30 |
| Held out | 15 | 22 | 15 | 24 | 15/24 | 24/24 |

The initial baseline scored 19 and 14 complete passes. A detailed sleep follow-up can also cite the registered hours source. After correcting that scoring rule, the table uses the same scorer for a replay of `a11e30a` and the candidate. Only development errors guided changes. The held-out score was visible in aggregate. These small sets share phrasing and topics. Treat both as regression fixtures now and freeze a fresh independently labelled set before further tuning.

## Demonstration

Choose **Ask AI** with the synthetic family. Try the following prompts.

| Prompt or action | Expected behaviour |
| --- | --- |
| What can we play today? | An age-filtered game using interest tags and recent play. Detailed mode adds a second step. |
| What can I offer for lunch? | Guidance for caregivers about tolerated food and supervision. No custom infant recipe or prescription. |
| How many hours of sleep? | Age range, safer sleep guidance for infants and public references. |
| Caregiver handover summary | Counts among up to 30 recent routine records, limited to today through now in India. Gaps and future entries are not observations. |
| Is honey safe for babies? in Myth checker | A warning for the eight-month demo profile with a source. Change language and choose **Explain to my family** to prepare a separate answer. |
| “A cousin recommended a pendant” in Myth checker | Insufficient evidence. |
| Baby cannot breathe | Emergency text and link, with no remote request. For testing, don't press the phone link. |

**Nora preferences** lets the user opt into past-topic continuity and private notes. For example, add a note about songs and ask for a game. Follow up with “Another?” in the same profile. The most recent answer sets the topic. Opening a historical item does not change server-side ordering. The **New** button clears the composer, leaving stored messages and memory preferences intact.

The history panel contains each user's questions and answers for the active child and mode. Bookmark, search, flag and delete individual entries there. Deleting an answer removes that exchange from future retrieval. Memory notes have their own edit and delete controls. Disabling memory stops retrieval of chat history and notes while keeping both stored. Profile interests and activity records still influence suggestions. The share preview is editable. Opening WhatsApp passes the preview text to WhatsApp via a URL, which may be recorded in browser history. Browser dictation or speech synthesis may use separate online services depending on the device. Do not use real children's details.

## Implementation and data boundaries

1. The authenticated route checks membership and the child ID, filters by user, role and child, and rechecks access before writing a message. The service has no credentials for the database. Callers must supply only authorized history and records.
2. The local service normalizes the question and checks urgent language before any topic selection or provider call. Clinical requests receive a fixed professional-care boundary. Suspicious instructions and external links are declined. The backend also keeps the model isolated from raw questions. No chat attachment or URL ingestion is enabled.
3. A small lexical index retrieves authored passages and source IDs. Selection uses completed age in months, the active topic, specified play interests, recent activity tags, allergy or restriction presence and low-energy preferences. Only fixed action text and source metadata are returned. The five answer styles change the composition or explanation. Scientific mode identifies the public basis and uncertainty. It cannot perform a literature review.
4. The myth checker recognizes a limited set of English propositions plus selected Hindi and Hinglish cues. It can classify supported, partially supported, unsupported or potentially harmful advice. It abstains when it cannot match a claim reliably. Unknown claims may receive relevant background with explicit uncertainty. Verdict labels currently use English.
5. Optional structured model generation is limited to ordering two **non-medical** play steps. The server supplies only a list of eligible public game descriptions and coarse tags such as preferred song or recent story. Raw questions, names, exact age, dates, free text, health notes and chat history stay on the app server. Eligible options and tags can still imply a rough age or interest. Treat the request as potentially sensitive.
6. Each step must be a distinct, eligible identifier. Unknown keys, invalid steps, refusals, incomplete results and failed connections trigger local composition. A model cannot write displayed advice or URLs. Saved answers carry provider status and successful model token counts. Failed or discarded generations can incur unrecorded charges.
7. The source registry is versioned in [nora_content.py](../server/nora_content.py). Publisher dates, publisher review dates and Nurtora review dates are separate. Null dates indicate unknown or pending information. Sources are selected from the registry without live link checks on each request. The administrative review process does not automatically replace runtime text. Promote individually reviewed revisions through code review and rerun regression tests.

## Knowledge and retrieval

The server builds a read-only public index in memory at startup. [Knowledge ingestion](../server/nora_knowledge.py) accepts the existing authored cards from [Nora content](../server/nora_content.py). It splits each into direct, rationale and extra sections, keeping English, Hindi and Hinglish together. Public game steps are individual chunks. The version digest covers text, source metadata and month bounds. Saved answers keep the IDs of the sections used and a snapshot of each cited source with its own version. Existing messages remain readable. Emergency and other fixed responses bypass retrieval and may have citations without chunk IDs.

Only registered HTTPS publisher hosts, nonempty metadata and parseable dates are accepted. Topic links come from the authored registry. These checks do not establish that a URL is live, that its contents support a particular sentence, or that a professional has reviewed it. Do not import family documents, raw web pages or model-proposed references. To update content, review the exact source edition, edit the registry, translations and age rules together, and rerun the offline evaluations. Keep unknown dates empty and professional status pending until documented approval.

[The API](../server/conversations.py) selects one authorized child. The local engine gets the nickname, birth date, permitted interests, allergy and restriction indicators, low-energy setting, timestamps and kinds of visible routine entries, activity titles and optional personal memory with the latest topic and step IDs. It rechecks access, settings and context before saving. A change can discard the answer but cannot recall a request already sent. No family records are embedded.

Safety and myth rules precede any online planning. Local topic matching, age filtering and personalization work without a model. The [planner and embedding interfaces](../server/nora_providers.py) accept only bounded play inputs in the online path. For an explicit recognized play theme and configured embedding model, the adapter sends a fixed public intent phrase and eligible game text as separate inputs. Cosine similarity ranks the valid vectors. The best three steps enter the generation schema. Without embeddings the planner receives the locally ordered eligible set. Only two distinct returned IDs from that set are accepted. The server supplies all displayed words and citations. This is a small retrieval foundation for authored material. It does not search medical literature or generate clinical guidance.

## Optional Gemini integration

Default and Render previews require no SDK, credentials or external calls. Run `python -m unittest server.test_nora server.test_nora_rag` for offline evaluations. To include the SDK serialization check in a separate development environment, install `python -m pip install -r requirements.txt -r requirements-gemini.txt` and repeat. The contract test replaces the HTTP transport. See Google's [Python SDK](https://github.com/googleapis/python-genai), [embedding input guidance](https://ai.google.dev/gemini-api/docs/embeddings) and [model catalogue](https://ai.google.dev/gemini-api/docs/models).

Only after separate authorization, privacy review and cost approval for a synthetic local trial:

1. Set `NORA_PROVIDER=gemini` and `NORA_GEMINI_AUTHORIZED=true` in the server environment. Inject `GEMINI_API_KEY` from a private secret store. Never set a public frontend variable or paste a key into a file, shell history, debug log or chat. The project does not autoload .env.
2. Set `GEMINI_GENERATION_MODEL` to an available Gemini model supporting structured JSON. Optionally set `GEMINI_EMBEDDING_MODEL` independently, for example `gemini-embedding-2`. Blank disables semantic reranking. Recheck current model support and run a synthetic evaluation before changing either model.
3. Restart locally. Check the operator External AI flag. An owner or parent must enable **Allow online play planning** in Nora preferences for Gemini. OpenAI consent does not carry over. Request a song game. Check the provider badge, returned evidence, operator overview and fallback behavior. Render blocks this path even if misconfigured.
4. Disable the operator flag to stop new remote requests. Revoke the preference, remove the key, restore `NORA_PROVIDER=local` and `NORA_GEMINI_AUTHORIZED=false`, then restart.

`GEMINI_TIMEOUT_MS` defaults to 5000 per attempt, clamped to 500-10000. `GEMINI_MAX_RETRIES` defaults to zero and permits at most two retries with exponential delay on 500, 502, 503 or 504 per operation. SDK automatic retries and continuation are disabled. A 429 starts a process-local 60-second cooldown. Timeouts, refusals, malformed responses and missing configuration use local play. The admin overview totals request attempts, retries, rate-limited answers and reported tokens for retained messages. Deletions, discarded responses and missing usage fields make this unsuitable for billing. There is no distributed budget enforcement or live model quality evaluation.

## Existing OpenAI integration

Keep `NORA_PROVIDER=local` for the normal demo. No API key is needed. For a controlled synthetic trial only, provide the following in the **server process** and restart.

| Setting | Value |
| --- | --- |
| NORA_PROVIDER | openai |
| OPENAI_MODEL | gpt-5.4-mini |
| OPENAI_API_KEY | Private server secret |

Enable the administrative `external_ai` flag. An owner or parent must also enable **Allow online play planning** in Nora preferences. For each request the server checks the flag, stored preference, request opt-in and family role. Selecting detailed play guidance exercises the structured planner. Inspect the returned provider field and the UI badge. A successful model composition is labelled **AI-assisted play**. Local responses use **Local guide**. Missing credentials and failed requests show a local fallback notice when the provider gate was reached.

The adapter uses HTTPS, a seven-second socket timeout and a strict schema in the Responses API. It sets `store: false`. This alone does not establish zero retention or acceptable child-data processing. Check vendor terms, regional availability, logs, contractual controls and data-handling requirements before any trial. No live provider request was made during the implementation tests.

Relevant API references are the [developer quickstart](https://developers.openai.com/api/docs/quickstart), [structured outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs), [model capabilities](https://developers.openai.com/api/docs/models/gpt-5.4-mini) and [data controls](https://developers.openai.com/api/docs/guides/your-data).

## Evidence and localization

Emergency language uses [NHS urgent warning signs](https://www.nhs.uk/baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/) and [poisoning guidance](https://www.nhs.uk/conditions/poisoning/). The emergency number shown is explicitly for India. Links from other countries may give different local numbers. Clinicians must evaluate consistency for India and other launch regions, including families with older children.

Food guidance draws on [WHO infant feeding](https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding), [UNICEF first foods](https://www.unicef.org/parenting/food-nutrition/feeding-your-baby-6-12-months), [CDC foods to avoid](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/foods-and-drinks-to-avoid-or-limit.html) and [CDC choking prevention](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/choking-hazards.html). Sleep guidance draws on [CDC safe sleep](https://www.cdc.gov/sudden-infant-death/sleep-safely/index.html) and [age ranges](https://www.cdc.gov/sleep/about/index.html). Play and caregiving guidance uses [UNICEF early play](https://www.unicef.org/parenting/child-development/baby-tips), [positive discipline](https://www.unicef.org/parenting/child-care/how-discipline-your-child-smart-and-healthy-way) and [parent wellbeing](https://www.unicef.org/parenting/mental-health/how-reduce-stress-parents). Public references do not constitute endorsement.

## Test results and launch gates

From the project root run `python -m unittest server.test_nora -v`. All 17 test methods passed locally. The suite uses synthetic data and simulated provider replies. It covers emergency precedence, drug units, instruction abuse, abstention, each claim category, age cutovers, citation allowlists, language selection, note and history effects, aggregate record scope, status labels, provider errors and data minimization. Tests caught compact dosage units and a false emergency match in “motor skills”. The API suite separately exercises family access, retrieval, feedback and deletion.

Passing tests establish behaviour for these fixtures. They cannot measure clinical safety. Keyword matching misses paraphrases and novel spellings, and can flag harmless questions. Free-form fact verification, clinician-reviewed emergency pathways, full regional translations, independently evaluated semantic matching, approved knowledge deployment, multimodal uploads, speech provider review, and full older-child coverage remain open.

Before a trial with families, obtain pediatrician, dietitian, language and local legal review. Record the exact article revision, text, reviewer, conflicts, jurisdiction, ages, expiry and signoff for each item. Require independently labelled emergency and ambiguous-claim cases across languages and age bands. Evaluate missed escalations, unnecessary escalations, unsupported answers, citation relevance, privacy and accessibility separately. Block release on missed critical cases, harmful guidance or data disclosure. Repeat when model, evidence, translations or safety logic change. Keep essential emergency access outside all plan limits. If an incident occurs, disable remote planning, retain minimal authorized evidence, investigate with the safety lead and update the test set before reinstatement.
