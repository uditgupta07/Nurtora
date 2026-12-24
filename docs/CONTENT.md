# Nurtora content guide

The local library is for parent-led demonstrations with synthetic profiles. Its sample meals, play ideas, lessons and conversations have **no clinical sign-off**. The references here support the underlying guidance. They do not constitute approval of Nurtora’s adaptations. No page is designed for a child to use independently.

## Nutrition

**Feeding Basics · pending professional review.** The seven sections in [Nutrition](../web/library.jsx) link to their sources. [WHO](https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding) and [India’s National Health Mission](https://nhm.gov.in/images/pdf/Nutrition/MAA-training-material/IYCF%20Training%20module.pdf#page=18) inform the overview. See also [CDC cues](https://www.cdc.gov/infant-toddler-nutrition/mealtime/signs-your-child-is-hungry-or-full.html), [NHS allergens](https://www.nhs.uk/baby/weaning-and-feeding/food-allergies-in-babies-and-young-children/) and [NHS milk transitions](https://www.nhs.uk/baby/weaning-and-feeding/drinks-and-cups-for-babies-and-young-children/). The profile birth date determines which section starts open. It never switches off breastfeeding.

Current and future days display flexible milk options from the parent-only profile. They are independent of recipe eligibility and do not generate tasks, reminders or serving targets. Logging from today creates a regular feed visible under the existing feeding permissions. Editing the preference never changes prior logs.

Read the [recipe release guide](REVIEW.md) for the distinction between samples, pending review and published versions. The source of the 21 examples is [recipes.json](../server/recipes.json). The server chooses which versions can appear before the web client applies profile and date filters.

The planner presents **optional examples**, never targets, portions, a nutritionally complete schedule or a prescription. Sample ingredients and preparation steps draw on the following public resources.

| Topic | Evidence and scope |
| --- | --- |
| Indian foods | [UNICEF India, February 2025, page 5](https://www.unicef.org/india/hi/media/17431/file/UNICEF%20%28nutrition%29-reports-%20Brief%20Young%20Child%20s%20Diet.pdf.pdf#page=5) shows rice with dal and spinach, banana and steamed apple. [National Health Mission training material](https://nhm.gov.in/images/pdf/Nutrition/MAA-training-material/IYCF%20Training%20module.pdf#page=53) discusses soft khichdi, mashed vegetables and ripe fruit. Nurtora adapts the dal and vegetable choices and omits added sugar. |
| Recipe ideas | NHS examples of [root vegetable mash](https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/root-vegetable-mash/), [avocado and banana](https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/smashed-avocado-and-banana/) and [scrambled egg](https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/scrambled-egg/) are intended for babies ready for solids from around six months. |
| Safety | [UNICEF feeding guidance](https://www.unicef.org/parenting/food-nutrition/feeding-your-baby-6-12-months), [CDC readiness](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html), [CDC choking prevention](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/choking-hazards.html), [CDC foods to avoid](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/foods-and-drinks-to-avoid-or-limit.html), [NHS hygiene](https://www.nhs.uk/baby/weaning-and-feeding/childrens-food-safety-and-hygiene/) inform parent prompts. |

The original eight editions retain the 6–12 completed month range. Thirteen Indian family meal drafts cover ages 13 months through 18 years. Both current age and age on the selected date must fit the edition. New age ranges and preferred slots are part of each submitted snapshot. The dishes, time estimates and age bands are editorial examples awaiting review. Background sources include [UNICEF India on family foods](https://www.unicef.org/india/stories/feeding-your-baby-12-years), [NHS preparation guidance](https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/preparing-food-safely/) and a [PM POSHAN school menu](https://pmposhan.education.gov.in/Files/PAB/PAB-2019-20/States/Bihar/1_State%20bihar-Write%20up%20%2027.5.19%20%281%29.pdf#page=8). These organisations have not endorsed the recipes.

The client rechecks the profile before applying saved swaps. It ranks other eligible ideas by the proportion of ingredients saved for this child. The [ingredient dictionary](../web/ingredients.mjs) recognises selected English and Indian names and simple restrictions such as dairy-free or no wheat. Unrecognised restrictions and allergies pause suggestions. Unclassified ingredients exclude a recipe. Vegan profiles exclude dairy and egg. Egg requires an explicit non-vegetarian preference and no recorded allergy. As a conservative demo limitation, peanut and pulse exclusions suppress the whole pulse group. The dictionary cannot establish allergy safety, assess cross-contact or support clinical diets.

### Food label checks

The checker uses [locally hosted Tesseract.js](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md) for English text. The photo and editable text remain in the open checker. The ingredients preview uses section headings. The [matcher](../web/label.mjs) checks the full text against the active profile, including separate declarations and possible cross-contact wording. Selected Hindi terms and transliterations work with manual input. Unrecognised allergy names use literal word matches. Compare the original pack even when there are no matches. OCR errors, negations, missing declarations and unfamiliar names can lead to false alarms and missed allergens.

Background references include [FSSAI labelling and display regulations](https://fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=19) and [FARE label reading guidance](https://www.foodallergy.org/sites/default/files/2024-05/FARE%20Understanding%20Food%20Labels.pdf). The dictionary and prompts await independent professional review. Scans cannot approve a recipe or change the child's allergy record.

### Pantry and shopping

The household budget option suppresses avocado. Grocery lists group ingredients from the chosen Monday–Sunday week. The kitchen tool matches English ingredient names and a few transliterations after user confirmation. Speech input depends on browser support and may use the browser’s provider. Full FSSAI label interpretation, seasonal supply, price estimates, clinical diet support and nutrient calculations are outside this preview.

**Before public use**, require a qualified paediatric dietitian to review each version and age band. Connect the approved catalogue to server policy, gate publication by approval status and re-evaluate all saved items after edits. Test allergy aliases, regional translations, budget choices, readiness, consistency, hygiene, and recall or withdrawal of an item. Keep a named reviewer, review date and version history. No review date has been assigned.

## Play and learning

The library includes 17 guided play invitations across ten skill areas and 15 bilingual lessons across age bands. Age ranges and minutes are editorial estimates. No ranking or prediction is derived from completion. Caregivers choose activities, try prompts off screen and log observations. Optional speech synthesis reads only the fixed story text. Printed lessons include a space for drawing or reflections. [UNICEF baby play](https://www.unicef.org/parenting/child-development/baby-tips), [nine-month interaction ideas](https://www.unicef.org/parenting/child-development/your-babys-developmental-milestones-9-months) and [WHO guidance for under-fives](https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more) informed the approach. The moon lesson links to [NASA](https://science.nasa.gov/resource/phases-of-the-moon-2/).

## Parenting practice

Seventeen topics include a situation, a possible response, an example conversation, a pitfall and a reference. The practice tool uses local keyword matching. Free-text practice notes are not saved or automatically sent to Nora. Continuing with Nora passes only a predefined situation and title as a draft. The exercise is unsuitable for emergencies, diagnosis or crisis triage. Professional and language review remain open.

Key sources include [UNICEF positive discipline](https://www.unicef.org/parenting/child-care/how-discipline-your-child-smart-and-healthy-way), [UNICEF India tantrums](https://www.unicef.org/india/parentingtips/handling-temper-tantrums), [NSPCC body safety](https://www.nspcc.org.uk/advice-for-families/pants-underwear-rule/), [UNICEF online safety](https://www.unicef.org/parenting/child-care/supporting-child-negative-online-experience) and the [Ministry of Women and Child Development’s Child Helpline](https://wcd.gov.in/public/child/child-helpline). Further article links appear in each topic.

## Verification

Run `node --test tests/library.test.mjs` from `web` on Node 24 with dependencies installed. The tests exercise server rendering of six screens across ages, activation dates, ingredient exclusions, unsupported restrictions and invalidation of saved swaps. The loader uses the Next.js installation’s SWC transform. Review that test helper when upgrading Next.
