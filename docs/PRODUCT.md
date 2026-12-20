# Product requirements and delivery order

## First release

Help a parent in India organise the next day of care, understand a small set of evidence-backed parenting topics, and hand over to another authorised adult. Optimise for an adult using one hand, limited time, inconsistent connectivity and a baby aged 6–12 months. Child profiles from birth through age 18 can record care. Outside the supported meal interval the planner directs families to appropriate support.

| Need | Acceptance criterion | Verification |
| --- | --- | --- |
| A useful first visit | A fictional family opens without credentials. Creating a new account starts a separate family. | Demo and onboarding browser journeys |
| An easier day | Two pending actions in low-energy mode, adjustable times, one-tap completion, per-child history | Home and calendar checks |
| Continuous care | An adult can start a nap, another can finish it once, and the saved entry appears in summaries. | API role tests and reload test |
| Safer meal exploration | Unsupported restrictions pause suggestions and changing a menu updates linked plans. | Library tests and browser swap |
| Parent-led play | Instructions show effort, materials, supervision and choices. Record progress without comparison. | Render and play log tests |
| Evidence and uncertainty | Nora cites a registry or declines. No drug doses. Safety information does not depend on plan. | Nora regression suite |
| Trust | Adult-controlled sharing, invitation expiry, role checks, personal memory controls, data access and deletion | Family and account tests |
| Demonstrable commercial options | Simulate a plan change and a booking without contacting anyone or charging money. | Local API and rendering tests |

## Product review

For a future consented study, measure task completion, caregiver handover accuracy, ability to locate sources, false reassurance reports and usability of opt-outs. Collect no identifiers in prototype analytics. Success is a parent able to finish a task and leave. Never rank children, create reward streaks or target minors with ads.

## Roadmap

1. **Local MVP** covers sign-up, profiles, routines, sample menus, play, Nora, advice, myth checking and settings. Keep the first-run demo isolated.
2. **Daily use** prioritises multi-device edit conflicts, per-child permissions, reliable notifications, a reviewed vaccination schedule, charts and private document handling.
3. **Personalisation** adds reviewed regional content and family-specific planning. Evaluate dialogue quality, retrieval reliability and safe media intake before accepting files or photographs.
4. **Commercial pilot** requires verified experts, separate patient communications, signed payment and store callbacks, entitlement tests and refunds. Preserve unconditional access to safety information.
5. **Production gates** include clinical and legal approval, independent security testing, PostgreSQL tenant policies, managed encryption, alerting, restore drills, accessibility, slow-device tests and release review. The order is a development roadmap. Production gates apply before any live pilot.

See [the tracker](TRACKER.md) for details and the remaining ideas from the founder’s brief.
