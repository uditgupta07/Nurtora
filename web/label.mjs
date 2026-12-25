// Screening vocabulary only. Always keep the full transcription visible.
const groups = [
  [
    "milk",
    "dairy",
    "cow milk",
    "cows milk",
    "cow's milk",
    "whey",
    "whey protein",
    "sodium caseinate",
    "skimmed milk powder",
    "casein",
    "lactose",
    "yogurt",
    "yoghurt",
    "caseinate",
    "caseinates",
    "milk solids",
    "ghee",
    "butter",
    "cheese",
    "paneer",
    "curd",
    "dahi",
    "milk powder",
    "doodh",
    "दूध",
  ],
  [
    "peanut",
    "peanuts",
    "groundnut",
    "groundnuts",
    "ground nut",
    "ground nuts",
    "moongphali",
    "mungfali",
    "moongfali",
    "moong phali",
    "मूंगफली",
  ],
  [
    "soy",
    "soya",
    "soybean",
    "soybeans",
    "soy lecithin",
    "soya lecithin",
    "tofu",
    "सोया",
  ],
  ["egg", "eggs", "albumen", "albumin", "ovalbumin", "anda", "अंडा"],
  ["wheat", "atta", "maida", "suji", "sooji", "semolina", "gehun", "गेहूं", "गेहूँ"],
  ["sesame", "til", "तिल"],
  ["shellfish", "crustaceans", "shrimp", "prawn", "prawns", "crab", "lobster"],
  ["fish", "tuna", "salmon", "anchovy", "anchovies"],
  [
    "sulphite",
    "sulphites",
    "sulfite",
    "sulfites",
    "sulphur dioxide",
    "sulfur dioxide",
  ],
  ["almond", "almonds", "badam", "बादाम"],
  ["cashew", "cashews", "kaju", "काजू"],
  ["walnut", "walnuts", "akhrot"],
  ["pistachio", "pistachios", "pista"],
  ["hazelnut", "hazelnuts"],
  ["coconut", "nariyal"],
  ["chickpea", "chickpeas", "chana", "besan", "gram flour"],
  ["mustard", "sarson", "rai"],
  ["rice", "chawal", "poha"],
  ["carrot", "carrots", "gajar"],
  ["banana", "bananas", "kela"],
  ["ragi", "finger millet"],
  ["moong", "mung", "green gram"],
  ["toor", "arhar", "pigeon pea"],
  ["lentils", "lentil", "masoor"],
];
const normalize = (text) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
const terms = new Map();
for (const group of groups)
  for (const name of group) terms.set(normalize(name), group);
const nuts = [
  "nuts",
  "nut",
  "tree nuts",
  "tree nut",
  ...["almond", "cashew", "walnut", "pistachio", "hazelnut"].flatMap((x) =>
    terms.get(x),
  ),
];
for (const key of ["tree nuts", "tree nut"]) terms.set(key, nuts);
for (const key of ["nuts", "nut"])
  terms.set(key, [...nuts, ...terms.get("peanut")]);
terms.set("gluten", ["gluten", "barley", "rye", "oats", ...terms.get("wheat")]);

export function ingredientText(text) {
  const heading = /\bingredients?(?:\s+list)?\b\s*[:\-]?|सामग्री\s*[:\-]?/i.exec(
    text,
  );
  if (!heading) return "";
  return ingredientList(text)
    .replace(/\s+/g, " ")
    .replace(/[;,. ]+$/, "")
    .trim();
}
// Read declarations even if OCR lost the heading. Keep advisory statements
// separate, including a facility that also "contains" the named allergen.
const advisory =
  /\b(?:may\s+(?:also\s+)?contain(?:s)?|traces?\s+of|(?:made|processed|manufactured|packed|produced)\s+(?:on|in|at)|shared\s+(?:equipment|facility)|same\s+(?:equipment|facility)|also handles|may be present|possible traces)\b/i;
const honey = ["honey", "shahad", "shehad", "शहद"];
const sweeteners = [
  "added sugar",
  "added sugars",
  "cane sugar",
  "brown sugar",
  "invert sugar",
  "sugar",
  "corn syrup",
  "glucose syrup",
  "syrup",
  "shakkar",
  "sucrose",
  "dextrose",
  "glucose",
  "fructose",
  "jaggery",
  "gur",
  "gud",
  "chini",
  "गुड़",
  "चीनी",
];
const salt = ["salt", "sodium chloride", "namak", "नमक"];
const choking = [
  "whole nuts",
  "whole peanuts",
  "popcorn",
  "whole seeds",
  "raisins",
  "raisin",
];
const known = new Set(
  [
    ...terms.keys(),
    ...honey,
    ...sweeteners,
    ...salt,
    ...choking,
    "water",
    "oats",
    "oat",
    "brown rice",
    "white rice",
    "sunflower",
    "olive",
    "potato",
    "potatoes",
    "sweet potato",
    "spinach",
    "palak",
    "tomato",
    "apple",
    "papaya",
    "mango",
    "avocado",
    "dal",
    "daal",
    "moong dal",
    "toor dal",
    "split moong dal",
    "rice flour",
    "ragi flour",
    "wheat flour",
    "poha",
    "pasteurised curd",
    "pasteurised whole milk",
    "pasteurised paneer",
    "pasteurised milk",
    "green peas",
    "peas",
    "bottle gourd",
    "lauki",
    "broken wheat",
    "wheat semolina",
    "red lentils",
    "sunflower oil",
    "coconut oil",
    "coconut milk",
    "peanut butter",
    "rice flakes",
    "whole wheat flour",
    "rolled oats",
    "oat flour",
    "corn",
    "maize",
    "corn flour",
    "millet",
    "turmeric",
    "cumin",
    "cinnamon",
    "whey powder",
  ].map(normalize),
);
const claim =
  /\b(?:free from|without|no added|no|does not contain|free of|contains no)\b|[- ]free\b/i;
function sections(text) {
  const result = [];
  const add = (value, trace) => {
    for (const field of value.split(/[,;]+/)) {
      if (field.trim()) result.push({ text: field, trace });
    }
  };
  // A wrapped "may contain" list stays advisory until a new declaration.
  for (const line of text.split(
    /(?:[.;](?!\d)|\n(?=\s*(?:contains?|ingredients?|allergens?)\b))/i,
  )) {
    const start = line.search(advisory);
    if (start < 0) add(line, false);
    else {
      add(line.slice(0, start), false);
      add(line.slice(start), true);
    }
  }
  return result;
}
// Unicode word tokens allow exact source quotes without compiling user regexes.
function findPhrase(text, phrases) {
  const tokens = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  const words = tokens.map((t) => normalize(t[0]));
  for (const phrase of phrases) {
    const target = normalize(phrase).split(" ");
    const i = words.findIndex(
      (w, j) =>
        w === target[0] && target.every((word, k) => words[j + k] === word),
    );
    if (i < 0) continue;
    const end = tokens[i + target.length - 1];
    return text.slice(tokens[i].index, end.index + end[0].length);
  }
}
function ingredientList(text) {
  const heading = /\bingredients?(?:\s+list)?\b\s*[:\-]?|सामग्री\s*[:\-]?/i.exec(
    text,
  );
  return (heading ? text.slice(heading.index + heading[0].length) : text)
    .split(advisory)[0]
    .split(
      /\b(?:contains?|allergens?|nutrition(?:al)?|allergy advice|storage|manufactured|best before|net weight|directions)\b/i,
    )[0]
    .trim();
}
function allergyEvidence(text, allergies) {
  const matches = [];
  const parts = sections(text);
  for (const allergy of new Set(allergies)) {
    const key = normalize(allergy);
    if (!key) continue;
    const phrases = terms.get(key) || [key];
    for (const part of parts) {
      const found = findPhrase(part.text, phrases);
      if (
        found &&
        !matches.some(
          (x) =>
            x.allergy === allergy &&
            x.trace === part.trace &&
            x.found === found &&
            x.field === part.text,
        )
      )
        matches.push({ allergy, found, trace: part.trace, field: part.text });
    }
  }
  return matches;
}

export function labelMatches(text, allergies) {
  return allergyEvidence(text, allergies).map(({ allergy, found, trace }) => ({
    allergy,
    found,
    trace,
  }));
}

export function assessLabel({
  text,
  months,
  allergies = [],
  complete = false,
  addedSugar = "",
  sodium = "",
}) {
  const concerns = [],
    gaps = [];
  const list = ingredientList(text);
  const validAge = Number.isInteger(months) && months >= 0 && months <= 227;
  if (!validAge) gaps.push("Check the selected child’s birth date.");
  else if (months < 6)
    gaps.push(
      "This checker cannot assess readiness for solids before around six months.",
    );
  if (!complete || !list)
    gaps.push(
      "Enter and confirm the full ingredient list and any allergy statements.",
    );
  const entries = list
    .replace(/\.$/, "")
    .split(/[,;\n()]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const unknown = entries.find((x) => !known.has(normalize(x)));
  if (unknown)
    gaps.push(
      "Could not verify “" +
        unknown.slice(0, 80) +
        "”. Check its spelling and components.",
    );
  if (
    !entries.length ||
    /[,;…]$|\.{2,}|\?|\b(?:etc|partial|unknown|incomplete)\b/i.test(list) ||
    list.split("(").length !== list.split(")").length
  )
    gaps.push("The list appears incomplete.");
  if (allergies.some((x) => !terms.has(normalize(x))))
    gaps.push(
      "Some profile allergies have no alias list. Check them manually.",
    );
  // Unknown words in a declaration must not be lost when slicing the list.
  for (const declaration of text.matchAll(
    /\b(?:contains|allergens?)\s*:?\s*([^.;\n]*)/gi,
  )) {
    if (
      declaration[1]
        .split(/,|\band\b/i)
        .some((term) => !known.has(normalize(term)))
    ) {
      gaps.push("Check the separate allergen statement against the package.");
      break;
    }
  }
  const uncertain = claim.test(text);
  if (
    text.length >= 12000 ||
    /[,;]\s*[,;]|\b(?:contains?|may contain)\s*:?\s*$/i.test(text)
  )
    gaps.push("Check for truncated text or missing declarations.");
  if (uncertain)
    gaps.push(
      "Separate package claims from ingredients. Negated wording needs a manual check.",
    );
  function add(
    found,
    reason,
    trace = false,
    allergy = null,
    ambiguous = false,
  ) {
    if (
      found &&
      !concerns.some(
        (c) => c.found === found && c.reason === reason && c.trace === trace,
      )
    )
      concerns.push({ found, reason, trace, allergy, ambiguous });
  }
  for (const { found, allergy, trace, field } of allergyEvidence(
    text,
    allergies,
  )) {
    const ambiguous =
      claim.test(field) ||
      (/^(milk|butter)$/i.test(found) &&
        /\b(?:(?:coconut|almond|soy|oat|rice) milk|(?:peanut|nut|almond|cocoa) butter)\b/i.test(
          field,
        ));
    add(
      found,
      trace
        ? "The package warns about possible contact with the recorded allergy “" +
            allergy +
            "”."
        : ambiguous
          ? "Check whether this wording actually refers to the recorded allergy “" +
            allergy +
            "”."
          : "This term matches the recorded allergy “" +
            allergy +
            "” or a related ingredient.",
      trace,
      allergy,
      ambiguous,
    );
  }
  const foodText = text.replace(
    /\bnutrition(?:al)?\b[\s\S]*?(?=\bingredients?\b|सामग्री|$)/gi,
    "",
  );
  for (const part of sections(foodText)) {
    const source = part.text;
    const flag = (aliases, why) =>
      add(
        findPhrase(source, aliases),
        why,
        part.trace,
        null,
        claim.test(source),
      );
    if (validAge && months < 12) {
      flag(honey, "Honey is a botulism concern before the first birthday.");
      flag(
        salt,
        "This looks like added salt. Babies under one should not have salt added to food.",
      );
    }
    if (validAge && months < 24)
      flag(
        sweeteners,
        "This may be an added sweetener. Added sugars are a concern for children under two.",
      );
    if (validAge && months < 60)
      flag(
        choking,
        "Whole or firm pieces may be a choking hazard for young children. Check the actual texture.",
      );
  }
  // Only compare solid foods on a common basis. Never infer added sugar from total sugar.
  function panel(value, max, name) {
    if (value === "") return null;
    if (!/^\d+(?:\.\d+)?$/.test(String(value)) || Number(value) > max) {
      gaps.push("Check the " + name + " value and units per 100 g.");
      return null;
    }
    return Number(value);
  }
  const added = panel(addedSugar, 100, "added sugar");
  const saltMg = panel(sodium, 100000, "sodium");
  if (added > 0 && validAge && months < 24)
    add(
      "Added sugar " + addedSugar + " g per 100 g",
      "The panel reports added sugar for a child under two.",
    );
  if (saltMg > 600)
    add(
      "Sodium " + sodium + " mg per 100 g",
      "Above the NHS high-sodium comparison for solid foods. This is not a child’s daily allowance.",
    );
  const status = concerns.some((c) => !c.trace && !c.ambiguous)
    ? "Known concern"
    : gaps.length || concerns.length
      ? "Needs more information"
      : "No matched concern in the entered text.";
  return { status, concerns, gaps };
}
