# Nurtora design system

The two leaves in the logo shelter a central figure. Fraunces carries the wordmark and greeting. Manrope handles data, fields and navigation. Both load from the build. The family portrait, play, food, storybook, birds, rest and wellbeing illustrations are original assets with [prompt notes](ART.md).

| Role | Light theme | Use |
| --- | --- | --- |
| Background | #faf9f5 | Quiet page surface |
| Paper | #ffffff | Records and forms |
| Text | #213c34 | Primary information |
| Action | #24664e | Links and current selection |
| Mint | #e4f1e7 | Navigation and support |
| Lavender | #eee9fd | Nora and rest |
| Peach | #ffeadc | Food and care |
| Butter | #fff2cd | Demo and mood |

Use the shared tokens in web/app/style.css and responsive treatments in web/app/refinements.css. Dark mode overrides surfaces and text. Aim for 44 px touch targets, 16 px form text on phones, 16–24 px gutters and 13–22 px corner radii. Compact controls still need a full touch audit. The rail changes to five bottom tabs below 981 px. Secondary navigation lives in Menu on phones. Browser dialogs support Escape. The app provides reduced motion, larger text and optional voice input. Preserve keyboard focus and combine colour with descriptive labels.

Keep recommendations optional. Distinguish sample food, fictional clinicians, local answers and simulations. Explain what is missing instead of implying data quality. Verify future changes at 320, 390, 768, 1024 and 1440 px with long names, large type, dark mode, a keyboard and a screen reader. Real-device and WCAG evaluation remain open.


## Visual review

[Desktop Home](dashboard.png) · [Phone Home](mobile.png)

| Surface | What changed |
| --- | --- |
| Home and navigation | The current child and age are visible in the greeting. A single log strip keeps seven shortcuts in reach. A lighter day prioritises remaining tasks. The menu groups daily care, parenting and account links. |
| Nutrition, development, learning and advice | Added a compact play selector, full-colour illustrations and dark surfaces. The planner distinguishes samples from published editions and explains unavailable recipes. |
| Nora and myth checking | Brought the question box above the bottom tabs on the tested phone. Kept language, memory, voice controls and emergency information nearby. |
| Health, family, calendar and notifications | Prioritised the handover on phones. Gave emergency actions a distinct colour. Consolidated date controls and explained empty reminders. |
| History, reports and wellbeing | Grouped history by date and added a filter reset. Moved the chart above the totals. Added a private check-in empty state. |
| Sign-in, setup, account and settings | Illustrated phone header, setup step count, more visible field boundaries and sticky dialog headings. |
| Experts, plans, offline and administration | Clarified selected plans and offline retry. Reduced vertical space used by operator navigation. Added a responsive recipe catalogue. |

The [usability checks](../web/tests/usability.cjs) cover keyboard return, filters, charts and the five responsive widths with larger text, reduced motion and dark mode. Automated checks cannot establish accessibility conformance. Test screen readers, virtual keyboards, touch accuracy and zoom on physical devices before a family pilot.
