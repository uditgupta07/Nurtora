-- Each decision is scoped to an immutable catalogue snapshot, never a free-text draft.
CREATE TABLE recipe_editions (
  item TEXT PRIMARY KEY REFERENCES reviews(id),
  recipe TEXT NOT NULL,
  version TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  reviewed INTEGER
);
CREATE INDEX recipe_editions_by_recipe ON recipe_editions(recipe);
INSERT INTO flags(key,enabled) VALUES('sample_recipes',1);
