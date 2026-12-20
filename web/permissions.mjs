export const careCategories = {
  feeding: {
    label: "Feeding & food",
    kinds: ["feed", "plan", "favorite", "food", "grocery", "inventory"],
  },
  sleep: { label: "Sleep", kinds: ["sleep"] },
  daily: { label: "Daily care", kinds: ["diaper", "mood", "note"] },
  activities: {
    label: "Play & learning",
    kinds: ["activity", "lesson", "tip"],
  },
  schedule: {
    label: "Schedule & handover",
    kinds: ["task", "reminder", "appointment", "checklist", "announcement"],
  },
};

export function canSee(family, kind) {
  if (["memory", "wellbeing"].includes(kind)) return true;
  if (["owner", "parent"].includes(family?.role)) return true;
  const category = Object.entries(careCategories).find(([, info]) =>
    info.kinds.includes(kind),
  )?.[0];
  return (
    !!category &&
    (family?.categories == null || family.categories.includes(category))
  );
}

export function canEdit(family, kind, record) {
  if (["memory", "wellbeing"].includes(kind)) return !record || record.mine;
  if (!canSee(family, kind) || family?.role === "viewer") return false;
  if (["parent", "owner"].includes(family?.role)) return true;
  return (
    !record ||
    record.mine ||
    ["task", "reminder", "checklist", "grocery"].includes(kind)
  );
}

export function sharingLabel(categories) {
  if (
    categories == null ||
    categories.length === Object.keys(careCategories).length
  )
    return "All shared care categories";
  return (
    categories
      .map((id) => careCategories[id]?.label)
      .filter(Boolean)
      .join(" · ") || "Profile and safety information only"
  );
}

export function selectedCategories(categories) {
  return categories ?? Object.keys(careCategories);
}

export function categoryPayload(categories) {
  return categories.length === Object.keys(careCategories).length
    ? null
    : categories;
}
