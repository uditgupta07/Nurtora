# Nurtora content guide

The local library is for parent-led demonstrations with synthetic profiles. Its sample meals, play ideas, lessons and conversations have **no clinical sign-off**. The references here support the underlying guidance. They do not constitute approval of Nurtora’s adaptations. No page is designed for a child to use independently.

## Nutrition

**Feeding Basics · pending professional review.** The seven sections in [Nutrition](../web/library.jsx) link to their sources. [WHO](https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding) and [India’s National Health Mission](https://nhm.gov.in/images/pdf/Nutrition/MAA-training-material/IYCF%20Training%20module.pdf#page=18) inform the overview. See also [CDC cues](https://www.cdc.gov/infant-toddler-nutrition/mealtime/signs-your-child-is-hungry-or-full.html), [NHS allergens](https://www.nhs.uk/baby/weaning-and-feeding/food-allergies-in-babies-and-young-children/) and [NHS milk transitions](https://www.nhs.uk/baby/weaning-and-feeding/drinks-and-cups-for-babies-and-young-children/). The profile birth date determines which section starts open. It never switches off breastfeeding.

Current and future days display flexible milk options from the parent-only profile. They are independent of recipe eligibility and do not generate tasks, reminders or serving targets. Logging from today creates a regular feed visible under the existing feeding permissions. Editing the preference never changes prior logs.

Read the [recipe release guide](REVIEW.md) for the distinction between samples, pending review and published versions. The source of the eight examples is [recipes.json](../server/recipes.json). The server chooses which versions can appear before the web client applies profile and date filters.

The planner presents **optional examples**, never targets, portions, a nutritionally complete schedule or a prescription. Sample ingredients and preparation steps draw on the following public resources.

| Topic | Evidence and scope |
| --- | --- |
| Indian foods | [UNICEF India, February 2025, page 5](https://www.unicef.org/india/hi/media/17431/file/UNICEF%20%28nutrition%29-reports-%20Brief%20Young%20Child%20s%20Diet.pdf.pdf#page=5) shows rice with dal and spinach, banana and steamed apple. [National Health Mission training material](https://nhm.gov.in/images/pdf/Nutrition/MAA-training-material/IYCF%20Training%20module.pdf#page=53) discusses soft khichdi, mashed vegetables and ripe fruit. Nurtora adapts the dal and vegetable choices and omits added sugar. |
| Recipe ideas | NHS examples of [root vegetable mash](https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/root-vegetable-mash/), [avocado and banana](https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/smashed-avocado-and-banana/) and [scrambled egg](https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/scrambled-egg/) are intended for babies ready for solids from around six months. |
| Safety | [UNICEF feeding guidance](https://www.unicef.org/parenting/food-nutrition/feeding-your-baby-6-12-months), [CDC readiness](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html), [CDC choking prevention](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/choking-hazards.html), [CDC foods to avoid](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/foods-and-drinks-to-avoid-or-limit.html), [NHS hygiene](https://www.nhs.uk/baby/weaning-and-feeding/childrens-food-safety-and-hygiene/) inform parent prompts. |

Eligibility checks happen in the web client for both the current age and the date selected. The supported interval is 6–12 completed months. Recipes are rechecked when opening a plan, so saved swaps cannot override current restrictions. Unknown allergy names or unparsed restrictions pause the planner. A conservative demo rule suppresses dal for recorded peanut allergies and egg recipes for any recorded allergy. These are product limitations, not claims about cross-reactivity. The filter is a small ingredient dictionary with limited spelling support. It cannot guarantee safety or detect cross-contact.

The household budget option suppresses avocado. Grocery lists group ingredients from the chosen Monday–Sunday week. The kitchen tool matches English ingredient names and a few transliterations after user confirmation. Speech input depends on browser support and may use the browser’s provider. Food labels use local text matching only. Photos, OCR, full FSSAI label interpretation, seasonal supply, price estimates, clinical diet support and nutrient calculations are outside this preview.

**Before public use**, require a qualified paediatric dietitian to review each version and age band. Connect the approved catalogue to server policy, gate publication by approval status and re-evaluate all saved items after edits. Test allergy aliases, regional translations, budget choices, readiness, consistency, hygiene, and recall or withdrawal of an item. Keep a named reviewer, review date and version history. No review date has been assigned.

## Play and learning

The library includes 17 guided play invitations across ten skill areas and 15 bilingual lessons across age bands. Age ranges and minutes are editorial estimates. No ranking or prediction is derived from completion. Caregivers choose activities, try prompts off screen and log observations. Optional speech synthesis reads only the fixed story text. Printed lessons include a space for drawing or reflections. [UNICEF baby play](https://www.unicef.org/parenting/child-development/baby-tips), [nine-month interaction ideas](https://www.unicef.org/parenting/child-development/your-babys-developmental-milestones-9-months) and [WHO guidance for under-fives](https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more) informed the approach. The moon lesson links to [NASA](https://science.nasa.gov/resource/phases-of-the-moon-2/).

## Parenting practice

Seventeen topics include a situation, a possible response, an example conversation, a pitfall and a reference. The practice tool uses local keyword matching. Free-text practice notes are not saved or automatically sent to Nora. Continuing with Nora passes only a predefined situation and title as a draft. The exercise is unsuitable for emergencies, diagnosis or crisis triage. Professional and language review remain open.

Key sources include [UNICEF positive discipline](https://www.unicef.org/parenting/child-care/how-discipline-your-child-smart-and-healthy-way), [UNICEF India tantrums](https://www.unicef.org/india/parentingtips/handling-temper-tantrums), [NSPCC body safety](https://www.nspcc.org.uk/advice-for-families/pants-underwear-rule/), [UNICEF online safety](https://www.unicef.org/parenting/child-care/supporting-child-negative-online-experience) and the [Ministry of Women and Child Development’s Child Helpline](https://wcd.gov.in/public/child/child-helpline). Further article links appear in each topic.

## Verification

Run `node --test tests/library.test.mjs` from `web` on Node 24 with dependencies installed. The tests exercise server rendering of six screens across ages, activation dates, ingredient exclusions, unsupported restrictions and invalidation of saved swaps. The loader uses the Next.js installation’s SWC transform. Review that test helper when upgrading Next.
