export const milkChoices = ["Breast milk", "Formula", "Both", "Neither"];
export function currentMilk(value) {
  if (value === "Breastfeeding") return "Breast milk";
  if (value === "Mixed feeding") return "Both";
  // Older “Solid foods” and “Other” answers don't say which milk is used.
  return milkChoices.includes(value) ? value : "";
}

export function milkBlocks(ctx, day) {
  if (
    !ctx.parent ||
    (ctx.canRead && !ctx.canRead("feed")) ||
    day < ctx.today ||
    day < ctx.child.dob
  )
    return [];
  const method = currentMilk(ctx.child.profile?.feedingMethod);
  const blocks = [];
  if (method === "Breast milk" || method === "Both")
    blocks.push("Breastfeeding");
  if (method === "Formula" || method === "Both") blocks.push("Formula");
  return blocks;
}
