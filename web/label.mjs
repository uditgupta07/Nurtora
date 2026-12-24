// Screening vocabulary only. Always keep the full transcription visible.
const groups = [
  [
    "milk",
    "dairy",
    "cow milk",
    "cows milk",
    "cow's milk",
    "whey",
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
    "मूंगफली",
  ],
  ["soy", "soya", "soybean", "soybeans", "tofu", "सोया"],
  ["egg", "eggs", "albumen", "anda", "अंडा"],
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
  return text
    .slice(heading.index + heading[0].length)
    .split(
      /\b(?:may contain(?:s)?|contains|allergens?|allergy (?:info|advice)|nutrition(?:al)?|storage|manufactured|best before|net weight|directions)\b/i,
    )[0]
    .replace(/\s+/g, " ")
    .replace(/[;,. ]+$/, "")
    .trim();
}

// Read all text, even outside the ingredients list or when OCR loses headings.
export function labelMatches(text, allergies) {
  const parts = text
    .replace(/\bmay\s+contains?\b/gi, "may contain")
    .split(
      /(?=\b(?:may contains?|traces? of|made in|processed in|manufactured in|contains|ingredients?)\b)|[.;]/i,
    );
  const matches = [];
  for (const allergy of new Set(allergies)) {
    const key = normalize(allergy);
    if (!key) continue;
    const phrases = terms.get(key) || [key];
    for (const part of parts) {
      const words = " " + normalize(part) + " ";
      const found = phrases.find((x) =>
        words.includes(" " + normalize(x) + " "),
      );
      if (!found) continue;
      const trace =
        /^\s*(?:may contains?|traces? of|made in|processed in|manufactured in)\b/i.test(
          part,
        );
      if (
        !matches.some(
          (x) =>
            x.allergy === allergy && x.trace === trace && x.found === found,
        )
      )
        matches.push({ allergy, found, trace });
    }
  }
  return matches;
}
