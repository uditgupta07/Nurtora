"use strict";
// Keep credentials in this document's memory only. All database strings use text nodes.
const $ = (id) => document.getElementById(id);
const pages = [
  "Overview",
  "Accounts",
  "Demo bookings",
  "Recipes",
  "Review queue",
  "Sources",
  "Safety",
  "Controls",
  "Audit",
];
let token = "",
  snapshot = null,
  active = pages[0],
  busy = false;
function node(tag, value, klass) {
  const item = document.createElement(tag);
  if (value !== undefined) item.textContent = value;
  if (klass) item.className = klass;
  return item;
}
function button(text, fn) {
  const b = node("button", text);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function box(title) {
  const card = node("section");
  card.append(node("h2", title));
  $("page").append(card);
  return card;
}
function line(card, heading, caption, ...controls) {
  const row = node("div", "", "line"),
    left = node("div"),
    right = node("div", "", "actions");
  left.append(node("b", heading), node("p", caption));
  right.append(...controls);
  row.append(left, right);
  card.append(row);
}
function date(epoch) {
  return new Date(epoch * 1000).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
function field(label, name, options, value) {
  const wrap = node("label", label);
  const input = node(
    options ? "select" : name === "draft" ? "textarea" : "input",
  );
  if (options)
    options.forEach((option) => input.add(new Option(option, option)));
  if (value) input.value = value;
  if (name === "url") input.type = "url";
  if (name === "secret") {
    input.type = "password";
    input.autocomplete = "off";
  }
  if (name === "draft") input.rows = 5;
  input.name = name;
  input.required = true;
  wrap.append(input);
  return wrap;
}
function form(card, title, inputs, handler) {
  const item = node("form");
  item.append(...inputs, node("button", title));
  item.onsubmit = (event) => {
    event.preventDefault();
    handler(Object.fromEntries(new FormData(item)));
  };
  card.append(item);
}
function lock() {
  token = "";
  snapshot = null;
  active = pages[0];
  $("page").replaceChildren();
  $("workspace").hidden = $("lock").hidden = true;
  $("access").hidden = false;
  $("notice").textContent = "";
  $("login").reset();
}
$("lock").onclick = lock;
window.addEventListener("pagehide", lock);
$("login").onsubmit = (event) => {
  event.preventDefault();
  token = event.target.token.value.trim();
  event.target.reset();
  call("/overview");
};
async function call(path, payload, method = "PATCH", secret = "") {
  if (busy) return;
  busy = true;
  $("notice").textContent = "Working…";
  try {
    const response = await fetch("/api/admin" + path, {
      method: payload ? method : "GET",
      cache: "no-store",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        "X-Reviewer-Token": secret,
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 409 && path.endsWith("/plan") && token) {
        $("notice").replaceChildren(
          node(
            "span",
            "Plan changed elsewhere. Your selection of " +
              payload.plan +
              " was not saved. ",
          ),
          button("Review current plans", () => call("/overview")),
        );
        $("notice").scrollIntoView({ block: "center" });
        return;
      }
      if (response.status === 401) lock();
      throw Error(data.error || "Request failed.");
    }
    if (!token) return;
    snapshot = data;
    $("access").hidden = true;
    $("workspace").hidden = $("lock").hidden = false;
    $("notice").textContent = payload ? "Changes saved." : "";
    render();
    return true;
  } catch (error) {
    $("notice").textContent = error.message;
    $("notice").scrollIntoView({ block: "center" });
  } finally {
    busy = false;
  }
}
function render() {
  const nav = document.querySelector("nav");
  nav.replaceChildren();
  for (const name of pages) {
    const b = button(name, () => {
      active = name;
      $("notice").textContent = "";
      render();
    });
    if (name === active) b.setAttribute("aria-current", "page");
    nav.append(b);
  }
  $("page").replaceChildren(node("h1", active));
  const s = snapshot;
  if (active === "Overview") {
    const grid = node("div", "", "grid");
    for (const [key, label] of Object.entries({
      users: "Verified accounts",
      demos: "Demo families",
      answers: "Nora answers",
      pending: "Pending reviews",
    })) {
      const tile = node("article");
      tile.append(node("small", label), node("div", s.summary[key], "stat"));
      grid.append(tile);
    }
    $("page").append(grid);
    if (s.noraUsage?.requests) {
      const { requests, retries, limited, tokens } = s.noraUsage;
      box("Gemini usage").append(
        node(
          "p",
          `${requests} requests including ${retries} retries. ${limited} rate-limited answers. ${tokens} reported tokens. Includes only retained answers and may differ from billing.`,
        ),
      );
    }
    const info = box("Local workspace");
    info.append(
      node(
        "p",
        "Plans are simulated. No payment provider is connected. All times are shown in India Standard Time. The booking desk shows sample slots and status without names, topics or conversation text.",
      ),
      button("Refresh metrics", () => call("/overview")),
    );
  }
  if (active === "Demo bookings") {
    const card = box("Simulated booking desk");
    card.append(
      node(
        "p",
        "Demo profiles only. No consultation or message is delivered. Times are in IST.",
      ),
      button("Refresh requests", () => call("/overview")),
    );
    for (const b of s.bookings) {
      const decide = (action, at) =>
        call("/bookings/" + b.id, { action, at, revision: b.revision });
      const controls = [];
      if (b.status === "requested")
        controls.push(button("Accept", () => decide("accept")));
      if (["requested", "reschedule proposed"].includes(b.status))
        controls.push(button("Decline", () => decide("decline")));
      if (["accepted", "rescheduled"].includes(b.status))
        controls.push(button("Mark completed", () => decide("complete")));
      line(
        card,
        b.expert + " / " + b.status,
        b.at + (b.proposed ? " proposed " + b.proposed : ""),
        ...controls,
      );
      if (!b.proposed) {
        const dateInput = field("New date", "day", null, b.at.slice(0, 10));
        dateInput.querySelector("input").type = "date";
        form(
          card,
          "Propose new time",
          [dateInput, field("Sample slot", "time", b.hours)],
          ({ day, time }) => decide("propose", day + "T" + time),
        );
      }
    }
  }
  if (active === "Accounts") {
    const card = box("Latest 150 verified accounts");
    if (!s.accounts.length) card.append(node("p", "No verified accounts yet."));
    for (const a of s.accounts) {
      const plan = field(
        "Demo plan",
        "plan",
        ["Free", "Premium", "Family"],
        a.plan,
      );
      plan.lastChild.setAttribute(
        "aria-label",
        "Demo plan for " + a.id.slice(0, 8),
      );
      plan.lastChild.onchange = async (e) => {
        const select = e.target;
        select.disabled = true;
        const saved = await call("/accounts/" + a.id + "/plan", {
          plan: select.value,
          revision: a.planRevision,
        });
        if (!saved) {
          select.value = a.plan;
          select.disabled = false;
        }
      };
      line(
        card,
        a.name + " · " + a.id.slice(0, 8),
        (a.demo ? "Synthetic · " : "") + date(a.created) + " · " + a.cycle,
        plan.lastChild,
        button(a.enabled ? "Suspend" : "Restore", () => {
          if (
            !a.enabled ||
            confirm("Suspend this account and sign out all of its sessions?")
          )
            call("/accounts/" + a.id, { enabled: !a.enabled });
        }),
      );
    }
  }
  if (active === "Recipes") {
    const card = box("Recipe catalogue");
    const samples =
      s.samplesAllowed &&
      s.flags.find((f) => f.key === "sample_recipes")?.enabled;
    card.append(
      node(
        "p",
        samples
          ? "Local demo · Unsubmitted recipes appear as samples. You can hide them in Controls."
          : "Only published recipes are available in the planner.",
      ),
      node(
        "p",
        "Submitting a recipe removes it from the demo while it is under review. Sign off in Review queue, then return here to publish that exact version. Withdrawal keeps the family’s feeding history.",
      ),
      button("Refresh catalogue", () => call("/overview")),
    );
    for (const recipe of s.recipes) {
      const item = node("details", "", "edition");
      const summary = node("summary");
      summary.append(
        node("b", recipe.title),
        node("span", recipe.status, "status"),
      );
      item.append(
        summary,
        node(
          "small",
          "Version " + recipe.version.slice(0, 12) + " · " + recipe.audience,
        ),
        node("p", recipe.minutes + " min · " + recipe.ingredients.join(", ")),
        node(
          "p",
          recipe.costBand +
            " household cost (estimate) · " +
            recipe.slots.join(", "),
        ),
        node(
          "p",
          "Allergen tags · " + (recipe.allergens.join(", ") || "None listed"),
        ),
        node("p", recipe.texture),
        node("p", recipe.choking),
        node("p", recipe.method),
        node("p", recipe.caution),
      );
      const source = node("a", recipe.source[0] + " ↗");
      source.href = recipe.source[1];
      source.target = "_blank";
      source.rel = "noreferrer";
      item.append(source);
      if (
        ["sample", "unsubmitted", "changed", "withdrawn"].includes(
          recipe.status,
        )
      ) {
        item.append(
          button("Send for review", () =>
            call(
              "/recipes/" + recipe.id + "/submit",
              { version: recipe.version },
              "POST",
            ),
          ),
        );
      } else if (recipe.status === "pending") {
        item.append(
          button("Open review queue", () => {
            active = "Review queue";
            render();
            document.getElementById("review-" + recipe.item)?.scrollIntoView();
          }),
        );
      } else if (["approved", "published"].includes(recipe.status)) {
        const publish = recipe.status === "approved";
        form(
          item,
          publish ? "Publish version" : "Withdraw version",
          [
            field(
              publish ? "Publication note" : "Reason for withdrawal",
              "note",
            ),
          ],
          ({ note }) => {
            if (
              confirm(
                (publish ? "Publish " : "Withdraw ") +
                  recipe.title +
                  " for all local families?",
              )
            )
              call("/recipes/" + recipe.item + "/release", {
                status: publish ? "published" : "withdrawn",
                note,
              });
          },
        );
      } else {
        item.append(
          node(
            "p",
            "Update the source catalogue with a revised version before resubmitting.",
          ),
        );
      }
      card.append(item);
    }
  }
  if (active === "Review queue") {
    const card = box("Submit a draft");
    card.append(
      node(
        "p",
        "Free-text drafts stay in this queue. Submit planner recipes from Recipes. Approval requires a separate credential issued to a qualified reviewer.",
      ),
    );
    form(
      card,
      "Submit for review",
      [
        field("Title", "title"),
        field("Category", "category", [
          "Recipe",
          "Activity",
          "Parenting",
          "AI knowledge",
          "Health",
          "Source",
        ]),
        field("Age group and region", "audience"),
        field("Primary source URL", "url"),
        field("Proposed content", "draft"),
      ],
      (data) => call("/drafts", data, "POST"),
    );
    for (const r of s.reviews.filter((r) => r.status === "pending")) {
      const item = box(r.title);
      item.id = "review-" + r.id;
      if (r.recipe)
        item.append(node("p", "Catalogue version " + r.version.slice(0, 12)));
      item.append(
        node("small", r.category + " · " + r.audience),
        node("p", r.draft, "details"),
        node("p", r.url, "details"),
      );
      form(
        item,
        "Record decision",
        [
          field("Decision", "status", ["needs revision", "rejected"]),
          field("Editorial rationale", "note"),
        ],
        (data) => call("/drafts/" + r.id, data),
      );
      if (
        s.reviewerConfigured &&
        (!r.recipe ||
          s.recipes.some((x) => x.item === r.id && x.status === "pending"))
      ) {
        const details = node("details");
        details.append(node("summary", "Professional sign-off"));
        form(
          details,
          "Sign off",
          [field("Review notes", "note"), field("Reviewer token", "secret")],
          (data) =>
            call(
              "/drafts/" + r.id,
              { status: "approved", note: data.note },
              "PATCH",
              data.secret,
            ),
        );
        item.append(details);
      }
    }
    const history = box("Decision history");
    if (!s.history.length) history.append(node("p", "No decisions recorded."));
    s.history.forEach((h) =>
      line(
        history,
        h.title +
          " · " +
          h.status +
          (h.version ? " · " + h.version.slice(0, 12) : ""),
        h.reviewer + " · " + date(h.created) + " · " + h.note,
      ),
    );
  }
  if (active === "Sources") {
    const card = box("Nora references");
    card.append(
      node(
        "p",
        "Versioned with the assistant. Submit proposed updates in the review queue.",
      ),
    );
    s.sources.forEach((r) => {
      const a = node("a", "View source ↗");
      a.href = r.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      line(
        card,
        r.title,
        [r.organization, r.region, r.ageGroup, r.reviewStatus].join(" · "),
        a,
      );
    });
  }
  if (active === "Safety") {
    const card = box("Safety and feedback");
    card.append(
      node(
        "p",
        "A risk signal or feedback is a prompt for review. It does not establish a safety incident. Only metadata appears here.",
      ),
    );
    if (!s.issues.length)
      card.append(node("p", "No safety signals or feedback yet."));
    for (const i of s.issues) {
      const status = field(
        "Status",
        "status",
        ["open", "triaged", "closed"],
        i.status,
      ).lastChild;
      status.setAttribute("aria-label", "Status for " + i.id.slice(0, 8));
      status.onchange = (e) =>
        call("/issues/" + i.id, { status: e.target.value });
      line(
        card,
        i.risk + " · " + i.provider + " · " + i.id.slice(0, 8),
        i.at.replace("T", " ") + (i.hasFeedback ? " · Feedback" : ""),
        status,
      );
    }
  }
  if (active === "Controls") {
    const card = box("Feature switches");
    const hints = {
      sample_recipes: [
        "Sample recipes",
        "Show unsubmitted ideas in the fictional demo. Review decisions and withdrawals always take priority.",
      ],
      external_ai: [
        "External AI",
        "Remote calls also require server configuration and a parent’s explicit opt-in.",
      ],
      new_invites: [
        "New invitations",
        "Existing invitation codes retain their original expiry.",
      ],
      demo_access: [
        "Demo access",
        "Already signed-in demos keep their sessions.",
      ],
    };
    s.flags
      .filter((f) => f.key !== "sample_recipes" || s.samplesAllowed)
      .forEach((f) =>
        line(
          card,
          ...hints[f.key],
          button(f.enabled ? "Turn off" : "Turn on", () =>
            call("/flags/" + f.key, { enabled: !f.enabled }),
          ),
        ),
      );
  }
  if (active === "Audit") {
    const card = box("Latest 60 events");
    if (!s.events.length) card.append(node("p", "No events yet."));
    s.events.forEach((e) =>
      line(
        card,
        e.action,
        date(e.created),
        node("code", e.actor?.slice(0, 8) || "—"),
      ),
    );
  }
}
