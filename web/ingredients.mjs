// Canonical catalogue names. A new ingredient needs an explicit classification.
const aliases = {
  Rice: ["chawal"],
  Poha: ["flattened rice", "rice flakes", "aval"],
  Carrot: ["gajar"],
  Banana: ["kela"],
  Apple: ["seb"],
  Papaya: ["papita"],
  Avocado: [],
  Spinach: ["palak"],
  "Sweet potato": ["shakarkandi", "sweet potatoes", "potato"],
  "Sunflower oil": ["sunflower"],
  "Vegetable oil spread": ["spread"],
  "Split moong dal": ["moong", "mung", "moong dal"],
  "Toor dal": ["toor", "arhar", "arhar dal"],
  "Red lentils": ["masoor", "masoor dal"],
  "Gram flour": ["besan", "chickpea flour"],
  "Green peas": ["matar", "peas"],
  "Bottle gourd": ["lauki", "dudhi"],
  Tomato: ["tamatar", "tomatoes"],
  "Ragi flour": ["ragi", "finger millet"],
  "Broken wheat": ["dalia", "daliya"],
  "Wheat semolina": ["suji", "sooji", "rava", "semolina"],
  Egg: ["anda"],
  "Pasteurised whole milk": ["milk", "doodh"],
  "Pasteurised curd": ["curd", "dahi", "yoghurt", "yogurt"],
  "Pasteurised paneer": ["paneer"],
};
const names = (x) =>
  [x.toLowerCase(), ...aliases[x]].flatMap((word) => [word, word + "s"]);
export function identifyIngredients(input, available) {
  const text = " " + input.toLowerCase().replace(/[^a-z]+/g, " ") + " ";
  // Match the more specific rice product first.
  return available.filter((x) =>
    names(x).some((word) =>
      (x === "Rice"
        ? text.replace(/flattened rice|rice flakes/g, " ")
        : text
      ).includes(" " + word + " "),
    ),
  );
}
const dairy = [
  "Pasteurised curd",
  "Pasteurised whole milk",
  "Pasteurised paneer",
  "Vegetable oil spread",
];
const pulses = [
  "Split moong dal",
  "Toor dal",
  "Red lentils",
  "Gram flour",
  "Green peas",
];
const families = [
  [dairy, ["dairy", "milk", "cow milk", "cow's milk", "lactose"]],
  [
    pulses,
    [
      "dal",
      "daal",
      "dals",
      "lentil",
      "lentils",
      "pulses",
      "legume",
      "legumes",
      "beans",
      "peanut",
      "peanuts",
      "groundnut",
      "chana",
      "chickpeas",
      "chickpea",
    ],
  ],
  [["Rice", "Poha"], []],
  [
    ["Broken wheat", "Wheat semolina"],
    ["wheat", "gluten"],
  ],
  [
    ["Sunflower oil", "Vegetable oil spread"],
    ["oil", "seed", "seeds"],
  ],
  [
    ["Vegetable oil spread"],
    [
      "soy",
      "soya",
      "tree nuts",
      "nuts",
      "nut",
      "cashew",
      "almond",
      "sesame",
      "fish",
      "shellfish",
      "mustard",
    ],
  ],
];
const exclusions = new Map(
  Object.keys(aliases).flatMap((x) => names(x).map((name) => [name, [x]])),
);
for (const [items, terms] of families) {
  for (const key of [...terms, ...items.flatMap(names)]) {
    exclusions.set(key, [
      ...new Set([...(exclusions.get(key) || []), ...items]),
    ]);
  }
}
export function ingredientFilter(diet, allergies, restrictions) {
  const blocked = new Set();
  if (diet !== "non-vegetarian" || allergies.length) blocked.add("Egg");
  if (diet === "vegan") dairy.forEach((x) => blocked.add(x));
  for (const term of [
    ...allergies,
    ...restrictions.map((t) => t.replace(/^no /, "").replace(/[ -]free$/, "")),
  ]) {
    const items = exclusions.get(term);
    if (!items) return () => false;
    items.forEach((x) => blocked.add(x));
  }
  return (x) => Object.hasOwn(aliases, x) && !blocked.has(x);
}
export function pantryMatch(item, stock) {
  const missing = item.ingredients.filter((x) => !stock.includes(x));
  return {
    ...item,
    missing,
    coverage: 1 - missing.length / item.ingredients.length,
  };
}
export const bestMatch = (a, b) => b.coverage - a.coverage;
