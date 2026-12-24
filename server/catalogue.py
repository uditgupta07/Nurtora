"""Serve only eligible catalogue entries. Editorial prose never becomes a recipe."""

import json
import os
from hashlib import sha256
from pathlib import Path

from fastapi import HTTPException


def read_library():
    source = json.loads(
        Path(__file__).with_name("recipes.json").read_text(encoding="utf8")
    )
    recipes = {}
    for row in source["recipes"]:
        recipe = {"audience": source["audience"], "caution": source["caution"], **row}
        if any(key in row for key in ("minMonths", "maxMonths", "slots")):
            if not (
                6 <= row["minMonths"] <= row["maxMonths"] <= 227
                and row["slots"]
                and set(row["slots"]) <= {"Breakfast", "Lunch", "Dinner"}
                and row["audience"]
                and row["caution"]
            ):
                raise ValueError("Invalid recipe age or meal slots")
        if recipe["id"] in recipes or not recipe["source"][1].startswith("https://"):
            raise ValueError("Invalid catalogue identifier or source")
        recipes[recipe["id"]] = recipe
    return recipes


LIBRARY = read_library()


def snapshot(recipe):
    return json.dumps(recipe, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def version(recipe):
    return sha256(snapshot(recipe).encode()).hexdigest()


def allow_samples():
    # Operators can turn samples off. A server configured for publication cannot turn them back on.
    return os.getenv("NURTORA_RECIPE_MODE", "demo") == "demo"


def catalogue(db, *, admin=False):
    samples = (
        allow_samples()
        and db.execute(
            "SELECT 1 FROM flags WHERE key='sample_recipes' AND enabled=1"
        ).fetchone()
    )
    latest = {
        row["recipe"]: row
        for row in db.execute(
            """SELECT e.*,r.status FROM recipe_editions e JOIN reviews r ON r.id=e.item
               WHERE e.rowid IN (SELECT MAX(rowid) FROM recipe_editions GROUP BY recipe)"""
        )
    }
    result = []
    for key, recipe in LIBRARY.items():
        current = version(recipe)
        row = latest.get(key)
        if not row:
            status = "sample" if samples else "unsubmitted"
        elif row["version"] != current or row["snapshot"] != snapshot(recipe):
            status = "changed"
        else:
            status = row["status"]
        if admin:
            result.append(
                dict(
                    recipe,
                    version=current,
                    status=status,
                    item=row["item"] if row else None,
                )
            )
        elif status in {"sample", "published"}:
            result.append(
                dict(
                    recipe,
                    version=current,
                    published=status == "published",
                    reviewed=row["reviewed"] if row else None,
                )
            )
    return result


def check_link(db, kind, data, previous=None):
    """Reject stale selections without blocking edits to historic observations."""
    if kind not in {"plan", "feed", "favorite"}:
        return
    if previous is not None and kind == "feed":
        if any(previous.get(k) != data.get(k) for k in ("recipe", "recipeVersion")):
            raise HTTPException(
                422, "A logged feed cannot be linked to a different recipe."
            )
        return
    if kind == "feed" and "recipe" not in data:
        return
    if not any(
        item["id"] == data.get("recipe")
        and item["version"] == data.get("recipeVersion")
        for item in catalogue(db)
    ):
        raise HTTPException(
            409,
            "This recipe has changed or is unavailable. Reopen the planner to choose another idea.",
        )
