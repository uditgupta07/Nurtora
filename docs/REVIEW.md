# Recipe review and withdrawal

The local build includes 32 unreviewed examples for fictional profiles. The release controls were tested with a temporary reviewer identity and disposable storage. **No professional has signed off on the included recipes.** A configured token alone cannot establish anyone’s qualifications.

## What families can see

| Status | Planner behaviour |
| --- | --- |
| Unsubmitted sample | Visible in demo mode when the sample switch is on. Labelled as a sample. |
| Pending, needs revision, rejected or changed | Unavailable. This includes changes to the ingredients, preparation, source, caution, age bounds, meal slots, audience, texture, choking precautions, allergen tags or cost band. |
| Approved | Held for an explicit operator release. |
| Published | The exact matching edition is available, subject to the existing profile and date filters. Its detail page shows the recorded review date. |
| Withdrawn | Unavailable even with samples enabled. A fresh submission, independent approval and operator action are required for a new release. |

Set `NURTORA_RECIPE_MODE=published` on the server before startup to enforce published-only mode. With the included unreviewed catalogue this leaves the planner empty. In default demo mode the operator can also disable **Controls → Sample recipes**. That switch affects all families on the local server. Re-enabling it cannot override a review decision.

## Operator workflow

1. Work on a trusted local server with fictional data. Open [Operations](http://127.0.0.1:8000/api/admin) using the private local operator token described in [README](../README.md).
2. Under **Recipes**, expand an entry. Check its audience, slots, source, ingredients, allergen tags, preparation, texture, choking precautions, approximate household cost and version. The updated metadata changes the version of every existing example. Previously submitted editions need fresh review before publication. Choose **Send for review** to freeze a copy. The sample leaves the planner at submission.
3. Use **Review queue** to request changes or reject the entry with a reason. For a revision, edit [the source catalogue](../server/recipes.json), check the ingredient filters and tests, restart the server and submit the changed version. Keep the recipe ID stable. Ordinary free-text drafts cannot be published as recipes.
4. Leave reviewer credentials unset until the reviewer’s qualifications and scope are verified. Approval requires a separate reviewer credential, configured name and written note for the exact submitted version. See [API](API.md). No credentials are included in the archive.
5. After sign-off, return to **Recipes**, enter the publication note and choose **Publish version**. The operator can subsequently use **Withdraw version** with a reason. Check **Decision history** for the recorded actions and version.
6. Check the affected planner, linked routines, pantry matches and favourites in a second browser. A connected page refreshes on return to the tab or at its next 30-second poll. The server immediately rejects stale recipe links. Copies already displayed offline cannot be recalled. Previously logged feeds remain in family history.

## Limits before a real pilot

An independent paediatric and nutrition review, reviewer identity verification, individual staff accounts, access controls and a real recall process are still needed. The current version check covers the submitted catalogue JSON. It does not verify later changes at external URLs, the app’s separate educational text or the clinical suitability of a meal for a child. Profile filters are a limited client-side demonstration. Test with real devices and obtain separate privacy and security reviews before any real family data is used.
