"use client";

import {
  ingredientFilter,
  identifyIngredients,
  pantryMatch,
  bestMatch,
} from "./ingredients.mjs";
import { VideoPreferences } from "./videos.jsx";
import LabelScan from "./label-scan.jsx";
import { ingredientText, assessLabel } from "./label.mjs";
import React, { useState, useEffect, useRef } from "react";
import {
  Apple,
  ArrowLeftRight,
  ArrowRight,
  Banana,
  BookOpen,
  Bookmark,
  CalendarDays,
  Carrot,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CookingPot,
  Ear,
  Egg,
  Eye,
  ExternalLink,
  Footprints,
  Hand,
  Heart,
  Home,
  Leaf,
  Lightbulb,
  MessageCircle,
  Mic,
  Music,
  Printer,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Smile,
  Sparkles,
  Sprout,
  Star,
  Trash2,
  Volume2,
  Waves,
  Wind,
} from "lucide-react";
import { Modal, Pending as Action, FlexibleFeeds, Toggle } from "./ui";
import { ageLabel, monthsOld, move as shift } from "./model.mjs";

const oneDay = 86400000;
const stamp = (iso) => Date.parse(iso + "T12:00:00Z");
const format = (iso, options = { day: "numeric", month: "short" }) =>
  new Date(stamp(iso)).toLocaleDateString("en-IN", {
    ...options,
    timeZone: "UTC",
  });
function weekOf(iso) {
  const offset = (new Date(stamp(iso)).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => shift(iso, i - offset));
}
const unique = (values) => Array.from(new Set(values));
const normal = (str) =>
  String(str ?? "")
    .toLowerCase()
    .trim();
const tokens = (value) =>
  String(value || "")
    .split(/[,;\n]+/)
    .map(normal)
    .filter(Boolean);
const has = (record, day) => record.at?.slice(0, 10) === day;
const colors = ["honey", "sage", "lilac", "peach"];

const unicef = "https://www.unicef.org/parenting/";
const cdc = "https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/";
const food = [
  "UNICEF · feeding at 6–12 months",
  unicef + "food-nutrition/feeding-your-baby-6-12-months",
];
const readiness = [
  "CDC · readiness & first foods",
  cdc + "when-what-and-how-to-introduce-solid-foods.html",
];
const choking = ["CDC · choking prevention", cdc + "choking-hazards.html"];
const screen = [
  "WHO · under-fives",
  "https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more",
];
const playSource = [
  "UNICEF · play in the first two years",
  unicef + "child-development/baby-tips",
];
const talkSource = [
  "UNICEF · interacting with your baby",
  unicef + "child-development/your-babys-developmental-milestones-9-months",
];
const positive = [
  "UNICEF · positive discipline",
  unicef + "child-care/how-discipline-your-child-smart-and-healthy-way",
];
const young = [
  "UNICEF · ages 0–5",
  "https://www.unicef.org/asia-pacific/place-for-parents/positive-parenting-ages-0-5",
];
const older = [
  "UNICEF · ages 6–10",
  "https://www.unicef.org/asia-pacific/place-for-parents/positive-parenting-tips-6-10",
];

function Reference({ source }) {
  return (
    <a
      className="lib-source"
      target="_blank"
      rel="noopener noreferrer"
      href={source[1]}
    >
      {source[0]} <ExternalLink size={14} />
    </a>
  );
}
function Glyph({ icon: Icon, tone = "sage" }) {
  return (
    <span className={"lib-glyph " + tone}>
      <Icon size={22} strokeWidth={1.7} />
    </span>
  );
}
function IconButton({ label, icon: Icon, ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="lib-icon"
      {...props}
    >
      <Icon size={19} />
    </button>
  );
}
function Feature({
  eyebrow,
  title,
  text,
  action,
  onClick,
  src,
  icon: Icon,
  tone = "sage",
}) {
  return (
    <div className={"lib-cover " + tone}>
      <div>
        <span className="lib-cap">{eyebrow}</span>
        <h2>{title}</h2>
        {text && <p>{text}</p>}
        <button className="btn" onClick={onClick}>
          {action} <ArrowRight size={17} />
        </button>
      </div>
      {src ? (
        <img alt="" src={src} width="220" height="220" />
      ) : (
        <Icon aria-hidden="true" strokeWidth={1.25} className="lib-emblem" />
      )}
    </div>
  );
}
function Filter({ options, selected, set }) {
  return (
    <div className="lib-chips">
      {options.map((option) => (
        <button
          type="button"
          key={option}
          aria-pressed={selected === option}
          onClick={() => set(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
function Topic({ icon, tone, title, meta, action, end }) {
  return (
    <button className="lib-topic" onClick={action}>
      <Glyph icon={icon} tone={tone} />
      <span>
        <strong>{title}</strong>
        <small>{meta}</small>
      </span>
      {end || <ChevronRight size={18} />}
    </button>
  );
}
function ChoiceRow({ title, meta, icon, action, tone, end }) {
  return (
    <div className="lib-row">
      <Topic {...{ title, meta, icon, action, tone }} />
      {end}
    </div>
  );
}
function SearchField({ value, set, placeholder }) {
  return (
    <label className="lib-search">
      <Search size={19} />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

// Recipe text comes only from the current server catalogue. Keep icons local.
const recipeIcons = { Banana, CookingPot, Carrot, Apple, Leaf, Sprout, Egg };
const sameEdition = (record, recipe) =>
  record?.data?.recipe === recipe.id &&
  (record.data.recipeVersion
    ? record.data.recipeVersion === recipe.version
    : !recipe.published);
function recipeLabel(recipe) {
  if (!recipe.published) return "Sample · pending professional review";
  return (
    "Published · reviewed " +
    new Date(recipe.reviewed * 1000).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    })
  );
}

// Unknown restrictions must not be silently treated as a successful allergen screen.
const ignore = [
  "none",
  "no known allergies",
  "no allergies",
  "no known",
  "nil",
  "n/a",
];
const allergiesOf = (child) =>
  tokens(child?.profile?.allergies).filter((a) => !ignore.includes(a));
const budgetOnly = (state) =>
  [
    "budget friendly",
    "budget",
    "low",
    "frugal",
    "basic",
    "value",
    "modest",
    "economy",
  ].includes(normal(state?.user?.preferences?.budget).replaceAll("-", " "));
export function recipeStage(months) {
  if (!(months >= 6 && months <= 227)) return "";
  if (months < 9) return "6–8 months";
  if (months < 12) return "9–11 months";
  if (months < 24) return "12–23 months";
  return "2 years and older";
}
const recipeMeta = (item) =>
  item.costBand + " cost · " + (item.published ? "Published" : "Sample");
function safeList({ child, months, state, records, today }, iso) {
  const profile = child?.profile || {};
  const age = child?.dob && iso ? monthsOld(child.dob, iso) : months;
  const current = child?.dob && today ? monthsOld(child.dob, today) : months;
  const allows = ingredientFilter(
    normal(profile.diet),
    allergiesOf(child),
    tokens(profile.restrictions).filter((x) => !ignore.includes(x)),
  );
  const stock = records.find((r) => r.kind === "inventory")?.data.items;
  return (state?.recipes ?? [])
    .map((item, i) => ({
      ...pantryMatch(item, Array.isArray(stock) ? stock : []),
      icon: recipeIcons[item.icon] || CookingPot,
      tone: colors[i % colors.length],
    }))
    .filter((item) => {
      if (
        ![age, current].every(
          (m) => recipeStage(m) && m >= item.minMonths && m <= item.maxMonths,
        )
      )
        return false;
      if (budgetOnly(state) && item.costBand !== "Lower") return false;
      return item.ingredients.every(allows);
    })
    .sort(
      (a, b) =>
        bestMatch(a, b) ||
        Number(recipeStage(b.minMonths) === recipeStage(age)) -
          Number(recipeStage(a.minMonths) === recipeStage(age)),
    );
}
const savedPlan = (records, day, slot) =>
  records.find(
    (r) => r.kind === "plan" && r.data?.day === day && r.data?.slot === slot,
  );
export function dayMeals(p, day = p.today) {
  const list = safeList(p, day);
  if (!list.length) return [];
  const isSample = p.state?.user?.demo && day === p.today;
  const index = isSample ? 0 : Math.floor(stamp(day) / oneDay);
  const selected = [];
  const slots = ["Breakfast", "Lunch", "Dinner"];
  const savedRows = slots.map((slot) => savedPlan(p.records, day, slot));
  for (const [i, slot] of slots.entries()) {
    const saved = savedRows[i];
    const pin = list.find((item) => sameEdition(saved, item));
    const choices = list.filter((item) => item.slots.includes(slot));
    const available = list.filter(
      (x) =>
        !selected.some((s) => s.id === x.id) &&
        !savedRows.slice(i + 1).some((row) => sameEdition(row, x)),
    );
    const ranked = choices
      .slice(index % Math.max(1, choices.length))
      .concat(choices.slice(0, index % Math.max(1, choices.length)))
      .sort(bestMatch);
    const pick = pin || ranked.find((x) => available.includes(x));
    if (pick) selected.push({ ...pick, slot, pinned: !!pin });
  }
  return selected;
}

const nhs = "https://www.nhs.uk/baby/weaning-and-feeding/";
const infantFeeding = [
  "WHO · Infant and young child feeding",
  "https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding",
];
const indiaFeeding = [
  "National Health Mission India · Infant and young child feeding",
  "https://nhm.gov.in/images/pdf/Nutrition/MAA-training-material/IYCF%20Training%20module.pdf#page=18",
];
const feedingTopics = [
  [
    "Starting solids",
    "Around six months, look for signs together. Can your baby sit upright with support, hold their head steady and swallow food instead of pushing it out? Age alone doesn’t show readiness. Avoid honey before the first birthday.",
    readiness,
    ["CDC · Foods to avoid", cdc + "foods-and-drinks-to-avoid-or-limit.html"],
  ],
  [
    "Hunger and fullness cues",
    "A baby may turn towards milk or bring hands to their mouth when hungry. An older baby may reach for food. Closing the mouth, turning away or pushing food away can mean they’ve had enough. Pause without pressure.",
    [
      "CDC · Hunger and fullness",
      "https://www.cdc.gov/infant-toddler-nutrition/mealtime/signs-your-child-is-hungry-or-full.html",
    ],
  ],
  [
    "Safe textures",
    "Start with soft textures your baby can manage, such as mashed food. As chewing and swallowing skills develop, gradually offer more texture. A birthday alone doesn’t decide the next step.",
    readiness,
    infantFeeding,
  ],
  [
    "Choking prevention",
    "Stay close and watch throughout the meal. Have your child sit upright and alert. Avoid hard, round or sticky pieces such as whole grapes, whole nuts and spoonfuls of thick nut butter. Change the shape and texture before serving.",
    choking,
    [
      "NHS · Preparing food safely",
      "https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/preparing-food-safely/",
    ],
  ],
  [
    "Allergens",
    "Once solids start, introduce common allergens one at a time so you can notice a reaction. Check ingredients and cross-contact warnings. If your child has eczema or a known allergy, discuss introductions with their paediatrician first.",
    [
      "NHS · Food allergies",
      nhs + "food-allergies-in-babies-and-young-children/",
    ],
  ],
  [
    "Food hygiene",
    "Wash your hands and your child’s hands before meals. Clean bowls, spoons, boards and work surfaces. Keep raw meat and eggs separate from food that’s ready to eat.",
    [
      "NHS · Food safety and hygiene",
      nhs + "childrens-food-safety-and-hygiene/",
    ],
  ],
  [
    "Milk transitions",
    "Starting solids doesn’t mean stopping milk feeds. Breast milk or infant formula remains the main milk drink during the first year. You can keep breastfeeding alongside family foods. Discuss changes with your child’s clinician, especially if allergies or special diets are involved.",
    infantFeeding,
    [
      "NHS · Milk and other drinks",
      nhs + "drinks-and-cups-for-babies-and-young-children/",
    ],
  ],
];

export function Safety({ p }) {
  const age = monthsOld(p.child.dob, p.today);
  return (
    <div className="lib-details feedingBasics">
      <div className="sharingNotice">
        <b>Pending professional review</b>General education for families. Your
        child’s clinician can help with individual questions.
      </div>
      <h3>
        {p.child.name} · {ageLabel(age)} old
      </h3>
      <p>
        Exclusive breastfeeding is generally recommended for the first six
        months. Around six months, complementary foods can begin alongside milk.
        Breastfeeding can continue to age two or beyond if you and your child
        wish. There’s no required stopping age.
      </p>
      <Reference source={infantFeeding} />
      <Reference source={indiaFeeding} />
      {feedingTopics.map(([topic, body, ...sources], index) => (
        <details key={topic} open={index === (age < 6 ? 1 : age < 12 ? 0 : 6)}>
          <summary>{topic}</summary>
          <p>{body}</p>
          {sources.map((source) => (
            <Reference key={source[1]} source={source} />
          ))}
        </details>
      ))}
    </div>
  );
}

function canWrite(p, record) {
  if (p.canWrite) {
    const type =
      record?.kind ||
      {
        Nutrition: "feed",
        Development: "activity",
        Learning: "lesson",
        Advice: "tip",
      }[p.page] ||
      "feed";
    return p.canWrite(type, record);
  }
  const role = p.state?.family?.role;
  if (role === "viewer") return false;
  if (
    role === "caregiver" &&
    record &&
    !record.mine &&
    record.kind !== "grocery"
  )
    return false;
  return true;
}
function Planner({ day, setDay, p, open }) {
  const [expanded, setExpanded] = useState(false);
  const month = day.slice(0, 7);
  const first = month + "-01";
  const daysInMonth = new Date(
    Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0),
  ).getUTCDate();
  const days = expanded
    ? [
        ...Array(weekOf(first).indexOf(first)).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => shift(first, i)),
      ]
    : weekOf(day);
  const meals = dayMeals(p, day);
  const move = (step) =>
    setDay(
      expanded
        ? step === 1
          ? shift(first, daysInMonth)
          : shift(first, -1)
        : shift(day, step * 7),
    );
  return (
    <section className="panel">
      <div className="lib-bar">
        <h2>Meal planner</h2>
        <button className="lib-link" onClick={() => setExpanded(!expanded)}>
          <CalendarDays size={17} />
          {expanded ? "Week" : "Month"}
        </button>
      </div>
      <div className="lib-bar">
        <strong>
          {recipeStage(monthsOld(p.child.dob, day)) || "Family meals"}
        </strong>
        <Toggle
          label="Budget-friendly"
          on={budgetOnly(p.state)}
          onChange={(v) =>
            p.prefs({ budget: v ? "Budget-friendly" : "Flexible" })
          }
        />
      </div>
      <small>
        {budgetOnly(p.state)
          ? "Lower-cost ideas only. Other saved choices stay hidden. "
          : ""}
        Household cost bands are estimates. Prices vary by region and season.
      </small>
      <div className="lib-bar lib-month">
        <IconButton
          label={expanded ? "Previous month" : "Previous week"}
          icon={ChevronLeft}
          onClick={() => move(-1)}
        />
        <strong>{format(day, { month: "long", year: "numeric" })}</strong>
        <IconButton
          label={expanded ? "Next month" : "Next week"}
          icon={ChevronRight}
          onClick={() => move(1)}
        />
      </div>
      <div className="lib-week">
        {["M", "T", "W", "T", "F", "S", "S"].map((text, i) => (
          <span key={i}>{text}</span>
        ))}
        {days.map((d, i) =>
          d ? (
            <button
              key={d}
              className={
                p.records.some((r) => r.kind === "plan" && r.data.day === d) &&
                dayMeals(p, d).some((meal) => meal.pinned)
                  ? "custom"
                  : ""
              }
              aria-pressed={day === d}
              aria-current={d === p.today ? "date" : undefined}
              aria-label={format(d, { dateStyle: "full" })}
              onClick={() => setDay(d)}
            >
              {+d.slice(-2)}
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
      <div className="lib-bar">
        <h3>
          {day === p.today
            ? "Today’s ideas"
            : format(day, { weekday: "long", day: "numeric", month: "short" })}
        </h3>
        {day !== p.today && (
          <button className="lib-link" onClick={() => setDay(p.today)}>
            Today
          </button>
        )}
      </div>
      <FlexibleFeeds ctx={p} day={day} />
      {meals.map((item) => {
        const logged = p.records.find(
          (r) => r.kind === "feed" && has(r, day) && r.title === item.title,
        );
        return (
          <ChoiceRow
            key={item.slot}
            title={item.title}
            icon={item.icon}
            tone={item.tone}
            meta={
              item.slot +
              " · " +
              item.minutes +
              " min" +
              (item.coverage === 1
                ? " · In kitchen"
                : item.coverage > 0
                  ? " · Also need " + item.missing.join(", ")
                  : "") +
              (logged ? " · Logged" : "") +
              (" · " + recipeMeta(item))
            }
            action={() => open("recipe", item)}
            end={
              day >= p.today &&
              canWrite(p, savedPlan(p.records, day, item.slot)) &&
              safeList(p, day).length > 1 && (
                <IconButton
                  label={"Swap " + item.slot.toLowerCase()}
                  icon={ArrowLeftRight}
                  onClick={() => open("swap", item)}
                />
              )
            }
          />
        );
      })}
      {!meals.length && (
        <p className="muted">
          {monthsOld(p.child.dob, day) < 6 ||
          monthsOld(p.child.dob, p.today) < 6
            ? "The solids planner starts around six months. See Feeding Basics for readiness signs."
            : !p.state.recipes?.length
              ? "No recipes are available from the library right now. Your feeding history is still here."
              : "No matching ideas. Check the selected date and profile. We pause suggestions for restrictions or allergies we can’t interpret. Please discuss suitable options with your paediatrician."}
        </p>
      )}
      {meals.length > 0 && (
        <p className="lib-hint">
          {meals.some((x) => !x.published)
            ? "Sample ideas are waiting for professional review. "
            : ""}
          Check labels and cross-contact risks. Ingredient matching cannot
          guarantee allergy safety. These are optional ideas. They don’t set a
          feeding schedule or replace your family’s plan.
        </p>
      )}
    </section>
  );
}
function Recipe({ p, day, item, close, open }) {
  const saved = p.records.find(
    (r) => r.kind === "favorite" && sameEdition(r, item),
  );
  const [portion, setPortion] = useState("Some");
  const [confirmed, setConfirmed] = useState(false);
  async function favorite() {
    const result = saved
      ? await p.remove(saved.id)
      : await p.save("favorite", item.title, {
          recipe: item.id,
          recipeVersion: item.version,
        });
    if (result != null)
      p.toast(saved ? "Removed from favourites" : "Saved to favourites");
  }
  async function log() {
    const ok = await p.save("feed", item.title, {
      recipe: item.id,
      recipeVersion: item.version,
      portion,
      ingredients: item.ingredients,
    });
    if (ok != null) {
      p.toast("Feeding logged");
      close();
    }
  }
  return (
    <div className="lib-details">
      <div className="lib-bar">
        <strong>
          {item.minutes} min · {item.audience}
        </strong>
        {canWrite(p, saved) && (
          <Action className="lib-link" onClick={favorite}>
            <Heart size={18} fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Save"}
          </Action>
        )}
      </div>
      <p className="lib-note">
        <strong>{recipeLabel(item)}</strong>
        <br />
        Check each ingredient first, including allergies and cross-contact.
      </p>
      <h3>Ingredients</h3>
      <p>{item.ingredients.join(" · ")}</p>
      <p>
        <strong>Estimated household cost</strong> · {item.costBand}
      </p>
      <p>
        <strong>Allergen tags</strong> ·{" "}
        {item.allergens.join(", ") || "None listed"}. Check all ingredients and
        packaging.
      </p>
      <h3>Prepare together</h3>
      <p>{item.method}</p>
      <p>
        <strong>Texture</strong> · {item.texture}
      </p>
      <p>
        <strong>Choking precautions</strong> · {item.choking}
      </p>
      <p>{item.caution}</p>
      <Reference source={item.source} />
      <Reference source={choking} />
      {canWrite(p) && (
        <>
          <h3>Log a feed now</h3>
          <Filter
            options={["A taste", "Some", "All offered", "Declined"]}
            selected={portion}
            set={setPortion}
          />
          <label className="lib-check">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I offered this food to {p.child.name}.
          </label>
          {confirmed && (
            <Action onClick={log}>
              <Check size={17} /> Log feeding
            </Action>
          )}
          {day >= p.today &&
            item.slot &&
            safeList(p, day).length > 1 &&
            canWrite(p, savedPlan(p.records, day, item.slot)) && (
              <button
                className="btn secondary"
                onClick={() => open("swap", item)}
              >
                <ArrowLeftRight size={17} />
                Change idea
              </button>
            )}
        </>
      )}
    </div>
  );
}
export function weeklyIngredients(p, day) {
  return unique(
    weekOf(day).flatMap((d) =>
      dayMeals(p, d).flatMap((item) => item.ingredients),
    ),
  ).sort();
}
function Groceries({ p, day }) {
  const week = weekOf(day);
  const ingredients = weeklyIngredients(p, day);
  const stocked =
    p.records.find((r) => r.kind === "inventory")?.data.items || [];
  const saved = p.records.find(
    (r) => r.kind === "grocery" && r.data.week === week[0],
  );
  const checked = saved?.data.items || [];
  const [busy, setBusy] = useState(false);
  async function toggle(item) {
    setBusy(true);
    const items = checked.includes(item)
      ? checked.filter((x) => x !== item)
      : [...checked, item];
    const data = { week: week[0], items };
    try {
      if (saved) await p.patch(saved.id, { data });
      else await p.save("grocery", "Groceries · " + format(week[0]), data);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="lib-details">
      <p>
        {format(week[0])} – {format(week[6])} · Ingredients from this week’s
        ideas. Check off what you already have.
      </p>
      {ingredients.length === 0 && <p>No meals available for this week.</p>}
      {ingredients.map((x) => (
        <label className="lib-check" key={x}>
          <input
            type="checkbox"
            disabled={busy || !canWrite(p, saved)}
            checked={checked.includes(x)}
            onChange={() => toggle(x)}
          />
          <span>{x}</span>
          {stocked.includes(x) && <small>In kitchen</small>}
        </label>
      ))}
    </div>
  );
}
function Kitchen({ p, day, open }) {
  const list = safeList(p, day);
  const available = unique(list.flatMap((item) => item.ingredients));
  const stock = p.records.find((r) => r.kind === "inventory");
  const [input, setInput] = useState((stock?.data.items || []).join(", "));
  const [confirmed, setConfirmed] = useState(false);
  const [picked, setPicked] = useState([]);
  const [reading, setReading] = useState(false);
  const [photoPending, setPhotoPending] = useState(false);
  const [voiceConsent, setVoiceConsent] = useState(false);
  const validPicked = picked.filter((x) => available.includes(x));
  function readPhoto(text) {
    const guesses = identifyIngredients(text, available);
    if (!guesses.length) {
      p.toast("No matches in eligible recipes. Enter ingredients manually.");
      return;
    }
    const items = unique([
      ...(confirmed ? validPicked : identifyIngredients(input, available)),
      ...guesses,
    ]);
    setInput(items.join(", "));
    setPicked(items);
    setConfirmed(true);
    setPhotoPending(true);
  }
  const [listening, setListening] = useState(false);
  const mic = useRef(null);
  const speech =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);
  useEffect(
    () => () => {
      if (mic.current) mic.current.abort();
    },
    [],
  );
  function dictate() {
    if (listening) {
      mic.current?.stop();
      return;
    }
    const listener = (mic.current = new speech());
    listener.lang = "en-IN";
    listener.onresult = (e) => {
      setInput((x) =>
        [x, e.results[0][0].transcript].filter(Boolean).join(", "),
      );
      setConfirmed(false);
    };
    listener.onend = () => setListening(false);
    listener.onerror = () =>
      p.toast("Voice input unavailable. Type ingredients instead.");
    try {
      listener.start();
      setListening(true);
    } catch {
      p.toast("Unable to use microphone");
    }
  }
  function identify() {
    setPicked(identifyIngredients(input, available));
    setConfirmed(true);
  }
  const matches = list
    .map((item) => pantryMatch(item, validPicked))
    .filter((x) => x.coverage > 0)
    .sort(bestMatch);
  return (
    <div className="lib-details">
      <p>
        Photograph ingredients or type their names. Review the matches before
        saving to prioritise them in the planner. Saved swaps stay in place.
      </p>
      <small>
        Photos stay on this device. Check each guess. Only ingredients used in
        eligible recipes are selectable.
      </small>
      {!listening && (
        <LabelScan kitchen onText={readPhoto} onReading={setReading} />
      )}
      <textarea
        disabled={reading}
        spellCheck={false}
        autoComplete="off"
        aria-label="Available ingredients"
        rows={3}
        maxLength={500}
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          setConfirmed(false);
        }}
        placeholder="Rice, moong dal, carrots…"
      />
      {speech && !reading && (
        <>
          <label className="lib-check">
            <input
              type="checkbox"
              checked={voiceConsent}
              disabled={listening}
              onChange={(e) => setVoiceConsent(e.target.checked)}
            />
            Allow my browser’s speech provider to process ingredient names for
            this session
          </label>
          {voiceConsent && (
            <button className="lib-link" onClick={dictate}>
              <Mic size={17} />
              {listening ? "Stop" : "Speak ingredients"}
            </button>
          )}
        </>
      )}
      {!reading &&
        (!confirmed ? (
          <button className="btn" onClick={identify}>
            Review ingredients <ArrowRight size={17} />
          </button>
        ) : (
          <>
            <h3>Check what’s in your kitchen</h3>
            {picked.length > 0 && !matches.length && (
              <p className="muted">
                No matching meals right now. Try another ingredient.
              </p>
            )}
            {!picked.length && (
              <small>
                Choose from the ingredients below to see matching ideas.
              </small>
            )}
            <div className="lib-chips">
              {available.map((x) => (
                <button
                  key={x}
                  aria-pressed={picked.includes(x)}
                  onClick={() => {
                    const next = validPicked.includes(x)
                      ? validPicked.filter((i) => i !== x)
                      : [...validPicked, x];
                    setPicked(next);
                    setInput(next.join(", "));
                  }}
                >
                  {picked.includes(x) && <Check size={14} />}
                  {x}
                </button>
              ))}
            </div>
            {photoPending && (
              <button
                className="btn"
                disabled={!validPicked.length}
                onClick={() => setPhotoPending(false)}
              >
                Confirm ingredients
              </button>
            )}
            {!photoPending && canWrite(p, stock) && (
              <Action
                className="lib-link"
                onClick={async () => {
                  const result = stock
                    ? await p.patch(stock.id, { data: { items: validPicked } })
                    : await p.save("inventory", "Kitchen ingredients", {
                        items: validPicked,
                      });
                  if (result != null) p.toast("Kitchen saved");
                }}
              >
                Save these ingredients
              </Action>
            )}
            {!photoPending &&
              matches.map((item) => (
                <Topic
                  key={item.id}
                  title={item.title}
                  icon={item.icon}
                  tone={item.tone}
                  meta={
                    item.missing.length
                      ? "Also need " +
                        item.missing.join(", ") +
                        (" · " + recipeMeta(item))
                      : "All ingredients selected" + (" · " + recipeMeta(item))
                  }
                  action={() => open("recipe", item)}
                />
              ))}
          </>
        ))}
    </div>
  );
}
function LabelReader({ p }) {
  const [label, setLabel] = useState("");
  const [reading, setReading] = useState(false);
  const [complete, setComplete] = useState(false);
  const [addedSugar, setAddedSugar] = useState("");
  const [sodium, setSodium] = useState("");
  const allergies = allergiesOf(p.child);
  const months = monthsOld(p.child.dob, p.today);
  const assessment = assessLabel({
    text: label,
    months,
    allergies,
    complete,
    addedSugar,
    sodium,
  });
  function updateLabel(next) {
    setLabel(next);
    setComplete(false);
  }
  function scanned(next) {
    updateLabel(next);
    setAddedSugar("");
    setSodium("");
  }
  const ingredients = ingredientText(label);
  return (
    <div className="lib-details">
      <strong>
        Checking for {p.child.name} · {ageLabel(months)} · Pending professional
        review
      </strong>
      <p>
        Use a sample label only. English photo recognition runs on this device.
        Photos and edits are discarded when you close the checker. Scanning
        replaces the text below.
      </p>
      <LabelScan onText={scanned} onReading={setReading} />
      <label className="field">
        Check and correct the full label
        <textarea
          maxLength={12000}
          aria-label="Ingredient label"
          placeholder="Paste ingredients and allergen statements here…"
          rows={5}
          disabled={reading}
          spellCheck={false}
          autoComplete="off"
          value={label}
          onChange={(e) => updateLabel(e.target.value)}
        />
      </label>
      {ingredients && (
        <p>
          <strong>Ingredients found</strong>
          <br />
          {ingredients}
        </p>
      )}
      <label className="lib-check">
        <input
          type="checkbox"
          checked={complete}
          disabled={reading || !label.trim()}
          onChange={(e) => setComplete(e.target.checked)}
        />
        I checked the complete ingredient list and allergy statements against
        the pack.
      </label>
      <details>
        <summary>Nutrition panel (optional)</summary>
        <p>
          For solid foods, copy values per 100 g. Leave missing values blank. Do
          not substitute total sugars for added sugar or salt for sodium.
        </p>
        <label className="field">
          Added sugar (g per 100 g)
          <input
            inputMode="decimal"
            autoComplete="off"
            maxLength={12}
            value={addedSugar}
            onChange={(e) => setAddedSugar(e.target.value)}
          />
        </label>
        <label className="field">
          Sodium (mg per 100 g)
          <input
            inputMode="decimal"
            autoComplete="off"
            maxLength={12}
            value={sodium}
            onChange={(e) => setSodium(e.target.value)}
          />
        </label>
      </details>
      <small>
        {allergies.length
          ? "Recorded allergies · " + allergies.join(", ")
          : "No allergies recorded. Profile matching is unavailable."}
      </small>
      <div aria-live="polite" className="stack">
        <h3>{assessment.status}</h3>
        {assessment.concerns.map(
          ({ found, reason, trace, allergy, ambiguous }, i) => (
            <p key={i} className="lib-note">
              <strong>
                {trace
                  ? "Possible cross-contact"
                  : ambiguous
                    ? "Check wording"
                    : allergy
                      ? "Potential match · " + allergy
                      : "Ingredient or panel concern"}
              </strong>
              <br />“{found}” — {reason}
            </p>
          ),
        )}
        {assessment.gaps.map((reason) => (
          <small key={reason}>{reason}</small>
        ))}
        {label.trim() &&
          allergies.length > 0 &&
          !assessment.concerns.some((c) => c.allergy) && (
            <small>
              No profile keywords detected. This does not rule out allergens.
            </small>
          )}
      </div>
      <p>
        Check the whole package. Scans and keyword checks can miss allergens or
        misread claims. This cannot confirm safety or replace professional
        advice.
      </p>
      <Reference
        source={[
          "NHS · Understanding food labels",
          "https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/how-to-read-food-labels/",
        ]}
      />
      <Reference
        source={[
          "NHS · Foods to avoid for babies and young children",
          "https://www.nhs.uk/baby/weaning-and-feeding/foods-to-avoid-giving-babies-and-young-children/",
        ]}
      />
      <Reference
        source={[
          "FSSAI · Labelling and Display",
          "https://fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=19",
        ]}
      />
      <Reference
        source={[
          "CDC · foods to avoid",
          cdc + "foods-and-drinks-to-avoid-or-limit.html",
        ]}
      />
      <Reference source={food} />
      <Reference source={choking} />
      <Reference source={readiness} />
    </div>
  );
}
function FoodDiary({ p }) {
  const [name, setName] = useState("");
  const [feedback, setFeedback] = useState("Tried");
  const items = p.records.filter((r) => r.kind === "food");
  async function log() {
    const ok = await p.save("food", name.trim(), { feedback });
    if (ok != null) {
      setName("");
      p.toast("Food added to the diary");
    }
  }
  return (
    <div className="lib-details">
      <p>
        Keep a note of first tastes and preferences. Record allergies separately
        in the child profile.
      </p>
      {canWrite(p) && (
        <>
          <input
            placeholder="Name of food"
            aria-label="Name of food"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={75}
          />
          <Filter
            options={["Tried", "Enjoyed", "Declined"]}
            selected={feedback}
            set={setFeedback}
          />
          {name.trim() && <Action onClick={log}>Add first taste</Action>}
        </>
      )}
      {!items.length && <small>No first tastes recorded yet.</small>}
      {items.map((item) => (
        <div className="lib-bar" key={item.id}>
          <div>
            <strong>{item.title}</strong>
            <small>
              {format(item.at.slice(0, 10))} · {item.data.feedback}
            </small>
          </div>
          {canWrite(p, item) && (
            <IconButton
              label={"Remove " + item.title}
              icon={Trash2}
              onClick={() => p.remove(item.id)}
            />
          )}
        </div>
      ))}
    </div>
  );
}
export function Nutrition(p) {
  const [day, setDay] = useState(p.today);
  const list = p.canRead?.("feed") === false ? [] : safeList(p, day);
  const [active, setActive] = useState({});
  const open = (name, item) => setActive({ name, item });
  const close = () => setActive({});
  useEffect(() => {
    const recipe = dayMeals(p).find((item) => item.id === p.focus);
    if (recipe) {
      setDay(p.today);
      open("recipe", recipe);
    }
  }, [p.focus, p.child.id]);
  const { name } = active;
  const current = list.find(
    (x) =>
      x.id === active.item?.id &&
      x.version === active.item?.version &&
      x.published === active.item?.published,
  );
  const item = current ? { ...current, slot: active.item.slot } : null;
  const expired = (name === "recipe" || name === "swap") && !item;
  const favorites = list.filter((item) =>
    p.records.some((r) => r.kind === "favorite" && sameEdition(r, item)),
  );
  const titles = {
    recipe: item?.title,
    swap: "Swap " + normal(item?.slot),
    saved: "Favourites",
    groceries: "Grocery list",
    diary: "First tastes",
    label: "Check a food label",
    kitchen: "What’s in my kitchen?",
    safety: "Feeding basics",
    browse: "Recipe collection",
  };
  async function swap(next) {
    const record = savedPlan(p.records, day, item.slot);
    const data = {
      day,
      slot: item.slot,
      recipe: next.id,
      recipeVersion: next.version,
    };
    const ok = record
      ? await p.patch(record.id, { title: next.title, data })
      : await p.save("plan", next.title, data);
    if (ok != null) {
      close();
      p.toast(item.slot + " updated");
    }
  }
  return (
    <div className="lib">
      <div className="lib-bar">
        <h1>Nutrition</h1>
        <button className="lib-link" onClick={() => open("saved")}>
          <Heart size={18} />
          Favourites ({favorites.length})
        </button>
      </div>
      <Feature
        src="/bowl.webp"
        tone="honey"
        eyebrow={
          list.length ? "From your pantry" : "Pending professional review"
        }
        title={list.length ? "What’s in my kitchen?" : "Feeding support"}
        text={
          list.length
            ? "See what you could make for " +
              p.child.name +
              " with ingredients you already have."
            : "Read the signs of readiness and learn about safer mealtimes."
        }
        action={list.length ? "Find recipes" : "Feeding basics"}
        onClick={() => open(list.length ? "kitchen" : "safety")}
      />
      <div className="lib-columns">
        <Planner {...{ p, day, setDay, open }} />
        <div className="lib-stack">
          <section className="panel">
            <h2>Kitchen tools</h2>
            {list.length > 0 && (
              <Topic
                icon={BookOpen}
                tone="peach"
                title="Recipe collection"
                meta={
                  list.length +
                  (list.length === 1 ? " idea" : " ideas") +
                  " · " +
                  recipeStage(monthsOld(p.child.dob, day))
                }
                action={() => open("browse")}
              />
            )}
            <Topic
              icon={ShoppingBasket}
              title="Grocery list"
              meta={"Week of " + format(weekOf(day)[0])}
              action={() => open("groceries")}
            />
            <Topic
              icon={Apple}
              tone="honey"
              title="First tastes"
              meta="Track foods and preferences"
              action={() => open("diary")}
            />
            {p.canRead?.("feed") !== false && (
              <Topic
                icon={Search}
                tone="lilac"
                title="Check a food label"
                meta="Scan, upload or type ingredients"
                action={() => open("label")}
              />
            )}
          </section>
          <section className="panel">
            <Topic
              icon={ShieldCheck}
              title="Feeding basics"
              meta="7 topics · Pending professional review"
              action={() => open("safety")}
            />
          </section>
        </div>
      </div>
      {name && (
        <Modal
          title={expired ? "Recipe unavailable" : titles[name]}
          onClose={close}
        >
          <div className="lib">
            {expired && (
              <div className="stack">
                <p>
                  This idea is no longer available for this profile and date.
                  Choose another from the current planner.
                </p>
                <button className="btn" onClick={close}>
                  Back to planner
                </button>
              </div>
            )}
            {name === "recipe" && item && (
              <Recipe {...{ p, day, item, close, open }} />
            )}
            {name === "swap" && item && (
              <div>
                <p>
                  Choose an idea for {format(day)}. Use only familiar
                  ingredients.
                </p>
                {list
                  .filter((x) => x.id !== item.id)
                  .map((x) => (
                    <Action
                      className="lib-topic"
                      key={x.id}
                      onClick={() => swap(x)}
                    >
                      <Glyph icon={x.icon} tone={x.tone} />
                      <span>
                        <strong>{x.title}</strong>
                        <small>
                          {x.ingredients.join(", ")} · {recipeMeta(x)}
                        </small>
                      </span>
                      <ArrowLeftRight size={18} />
                    </Action>
                  ))}
              </div>
            )}
            {name === "saved" && !favorites.length && (
              <p>
                No favourites match this profile and date. Open an idea and tap
                Save.
              </p>
            )}
            {["saved", "browse"].includes(name) && (
              <div>
                <h3>{recipeStage(monthsOld(p.child.dob, day))}</h3>
                <p>
                  Approximate household costs.{" "}
                  {budgetOnly(p.state) ? "Showing lower-cost ideas only." : ""}{" "}
                  Samples await professional review.
                </p>
                {(name === "saved" ? favorites : list).map((x) => (
                  <Topic
                    key={x.id}
                    icon={x.icon}
                    tone={x.tone}
                    title={x.title}
                    meta={x.ingredients.join(", ") + " · " + recipeMeta(x)}
                    action={() => open("recipe", x)}
                  />
                ))}
              </div>
            )}
            {name === "groceries" && <Groceries {...{ p, day }} />}
            {name === "kitchen" &&
              (p.canRead?.("feed") !== false ? (
                <Kitchen key={p.child.id} {...{ p, day, open }} />
              ) : (
                <p>Feeding access is required.</p>
              ))}
            {name === "label" &&
              (p.canRead?.("feed") !== false ? (
                <LabelReader key={p.child.id} p={p} />
              ) : (
                <p>Feeding access is required.</p>
              ))}
            {name === "diary" && <FoodDiary p={p} />}
            {name === "safety" && <Safety p={p} />}
          </div>
        </Modal>
      )}
    </div>
  );
}

// These are invitations to play. No scores, countdowns or expected outcomes.
const playIdeas = [
  [
    "peekaboo",
    "Peekaboo together",
    "Cognitive",
    Eye,
    6,
    30,
    3,
    "Just your hands",
    "Practise anticipating a familiar face and sharing a surprise.",
    [
      "Sit face to face and smile. Give your child time to notice you.",
      "Cover your own eyes with your hands for a moment. Leave your baby’s face clear.",
      "Open your hands and say “Peekaboo!” Pause for a look, sound or smile before trying again.",
    ],
    "Keep your voice gentle. Skip the surprise if it feels unsettling.",
  ],
  [
    "echo",
    "An echo just for you",
    "Language",
    Ear,
    0,
    24,
    2,
    "Your voices",
    "Explore early turn-taking in the sounds your baby already makes.",
    [
      "Hold your baby comfortably with their head supported.",
      "Listen for a little sound and repeat it softly.",
      "Wait. Follow the next look or sound with one short reply.",
    ],
    "Keep sounds soft and away from little ears.",
  ],
  [
    "music",
    "Rain on the roof",
    "Creative",
    Music,
    3,
    36,
    3,
    "Your fingertips",
    "Notice changes in rhythm, volume and silence.",
    [
      "Tap two fingers softly on your own knee.",
      "Hum a familiar tune. Pause the tapping when you take a breath.",
      "Try slower taps and see which sound holds your child’s attention.",
    ],
    "Play quietly. Avoid tapping on your child or using loose objects.",
  ],
  [
    "faces",
    "A little smile",
    "Emotional",
    Smile,
    0,
    36,
    2,
    "A familiar face",
    "Share expressions and put simple words to feelings.",
    [
      "Settle close enough for your baby to see you.",
      "Offer a smile. Notice what changes in their face.",
      "Say “You look curious” or “You seem tired.” Let them look away.",
    ],
    "Keep the game gentle. Never require eye contact.",
  ],
  [
    "reach",
    "A toy within reach",
    "Gross motor",
    Hand,
    6,
    18,
    4,
    "A large one-piece baby toy and clear floor space",
    "Give time to explore reaching, shifting weight and choosing when to move.",
    [
      "Sit beside your awake baby on a clear, firm floor mat.",
      "Offer a toy just within easy reach, slightly to one side.",
      "Wait for a look or reach, then let them explore at their own pace.",
    ],
    "Stay within arm’s reach. Never pull a limb or force sitting, standing or crawling.",
  ],
  [
    "hands",
    "From hand to hand",
    "Fine motor",
    Hand,
    6,
    24,
    4,
    "One large, washable baby ring",
    "Explore how the same object feels in each hand.",
    [
      "Show the ring in your own hands and pass it slowly from one to the other.",
      "Offer it near the middle of your child’s reach.",
      "Allow time to hold, explore or release it. Narrate one thing you notice.",
    ],
    "Use an intact, age-rated, one-piece toy that cannot fit inside the mouth. No cords or loose pieces.",
  ],
  [
    "wave",
    "Hello, goodbye",
    "Social",
    Hand,
    6,
    36,
    2,
    "A familiar adult",
    "Connect gestures with social routines.",
    [
      "Wave as a familiar adult comes into view.",
      "Say their name and offer time for a response.",
      "Wave again together before they leave. Any response is welcome.",
    ],
    "Respect hesitation. No forced greetings or hand movements.",
  ],
  [
    "cup",
    "Where’s the cup?",
    "Problem-solving",
    Eye,
    6,
    30,
    4,
    "A clean, large unbreakable cup",
    "Try looking for a familiar object that moves in and out of view.",
    [
      "Hold the empty cup and name it.",
      "Slowly move it partly behind your back. Ask where it went.",
      "Bring it back into view and name it again. Try the other side.",
    ],
    "Keep the cup with you. Use no lids or detachable parts.",
  ],
  [
    "choose",
    "Pick a song",
    "Independence",
    Music,
    6,
    48,
    3,
    "Two familiar tunes",
    "Make room for preferences in an everyday routine.",
    [
      "Hum the first line of two songs, one at a time.",
      "Notice an expression or movement. Repeat the one that seems to catch their interest.",
      "Try it again during tomorrow’s dressing routine.",
    ],
    "Stop when your child looks away or seems tired.",
  ],
  [
    "ball",
    "Slow ball roll",
    "Physical",
    Waves,
    6,
    48,
    4,
    "One large, light, age-rated soft ball",
    "Connect a moving object with a gentle push.",
    [
      "Find a clear, level space away from steps.",
      "Roll the ball slowly across your child’s view while you stay close.",
      "Pause and let them decide whether to watch, reach or push.",
    ],
    "Use a ball far too large to fit in a mouth, with no detachable parts. A grown-up retrieves it each time.",
  ],
  [
    "book",
    "The story in one picture",
    "Language",
    BookOpen,
    0,
    60,
    3,
    "A sturdy picture book",
    "Connect words with everyday objects and stories.",
    [
      "Hold the book so you can both see one picture.",
      "Name something your child seems interested in. Say it in another home language if you like.",
      "Add a sound or a tiny story. Stay on that page while they’re interested.",
    ],
    "Hold the book yourself with infants. Check that pages are intact.",
  ],
  [
    "pairs",
    "Laundry detectives",
    "Problem-solving",
    Home,
    18,
    96,
    6,
    "Clean, full-sized towels",
    "Notice similarities, differences and useful ways to group things.",
    [
      "Lay out two colours of clean towels together.",
      "Invite your child to find two that look alike.",
      "Make a pile for each colour, then try sorting by size instead.",
    ],
    "Use dry cloths on a clear floor and keep them away from faces, machines and detergent.",
  ],
  [
    "clouds",
    "Cloud detectives",
    "Creative",
    Wind,
    24,
    216,
    3,
    "A safe view of clouds",
    "Use observation as a springboard for a short shared story.",
    [
      "Look at the clouds from a safe place.",
      "Choose a cloud and describe a shape it reminds you of.",
      "Take turns adding a sentence about where that shape might be going.",
    ],
    "Look away from the sun and stay away from ledges and traffic.",
  ],
  [
    "soundmap",
    "Sound map",
    "Cognitive",
    Ear,
    36,
    240,
    2,
    "A quiet spot",
    "Practise noticing the direction and distance of sounds.",
    [
      "Sit somewhere comfortable together. Listen to the sounds around you.",
      "Each choose one sound and point in its direction.",
      "Compare which sound seems closest. What clue did each of you use?",
    ],
    "Use everyday sounds at their normal volume. Stay clear of traffic.",
  ],
  [
    "market",
    "A pretend market",
    "Independence",
    ShoppingBasket,
    48,
    240,
    8,
    "Paper and pencils",
    "Try making choices with a limited budget.",
    [
      "Write down three groceries and invent a price for each.",
      "Agree on a budget that covers only two.",
      "Take turns making a basket within budget. What would you swap and why?",
    ],
    "Use pretend prices. Keep real family finances private.",
  ],
  [
    "bridge",
    "The paper bridge",
    "Problem-solving",
    Lightbulb,
    60,
    240,
    10,
    "Two thin books and a sheet of paper",
    "Compare different designs by changing one thing at a time.",
    [
      "Leave a small gap between two books on the floor. Lay paper across it.",
      "Notice how the paper bends. Ask what might happen with a fold.",
      "Make accordion folds and try again. Talk through what changed.",
    ],
    "Use only light materials, away from stairs and walkways.",
  ],
  [
    "perspective",
    "Two sides to the story",
    "Social",
    MessageCircle,
    72,
    240,
    5,
    "An imagined situation",
    "Practise considering another point of view.",
    [
      "Imagine two friends who both want to pick the next game.",
      "Take a role each and explain why your choice matters.",
      "Switch roles and suggest a next step that respects both friends.",
    ],
    "Choose a fictional topic and let either person pass.",
  ],
  [
    "sound-turn",
    "Two sounds, one turn",
    "Language",
    Ear,
    0,
    35,
    3,
    "Your voices",
    "Notice how a conversation can include pauses.",
    [
      "Settle together in a supported position.",
      "Repeat a gentle sound your child makes.",
      "Pause for any response and take turns.",
    ],
    "Keep your voice soft and stop at signs of discomfort.",
    "Mirror a look or gesture instead of a sound.",
  ],
  [
    "mirror-slow",
    "Slow-motion mirrors",
    "Movement",
    Hand,
    6,
    95,
    4,
    "A comfortable clear space",
    "Explore movement together.",
    [
      "Sit facing each other with support as needed.",
      "Open and close your hands slowly.",
      "Let your child choose the next movement.",
    ],
    "Keep within comfortable reach. Never pull limbs.",
    "Use a blink or a small finger movement.",
  ],
  [
    "wave-game",
    "Choose a greeting",
    "Social interaction",
    Smile,
    6,
    143,
    4,
    "A familiar adult",
    "Try a greeting that feels comfortable.",
    [
      "Offer a wave and a smile.",
      "Wait for a response without asking for eye contact.",
      "Let your child lead the next greeting.",
    ],
    "Respect a choice to stop or move away.",
    "Offer a spoken greeting or a nod instead of waving.",
  ],
  [
    "cloth",
    "Soft and smooth",
    "Sensory exploration",
    Leaf,
    6,
    71,
    4,
    "Two large clean towels",
    "Explore differences in texture.",
    [
      "Keep both towels in your hands.",
      "Offer a corner for a brief touch.",
      "Describe the textures and pause for a preference.",
    ],
    "Keep fabric away from the face. Avoid loose threads.",
    "Describe the towels or show their colours without touching.",
  ],
  [
    "sequence",
    "What comes next?",
    "Problem solving",
    Eye,
    12,
    227,
    6,
    "A familiar routine",
    "Think through an order together.",
    [
      "Name two steps from getting ready.",
      "Ask which comes first and act it out.",
      "For older children, invite another way to organise the steps.",
    ],
    "Use pretend actions away from stairs or hot surfaces.",
    "Offer two choices and accept a point, sign or look.",
  ],
  [
    "laundry",
    "Laundry partners",
    "Daily living",
    Heart,
    24,
    227,
    7,
    "Clean shirts",
    "Share a household job.",
    [
      "Choose two clean shirts.",
      "Match sleeves or fold side by side.",
      "Decide together where to put them.",
    ],
    "Stay together, away from machines, cords and detergents.",
    "Sit together and let your child direct your hands verbally or with gestures.",
  ],
].map(
  (
    [
      id,
      title,
      category,
      icon,
      min,
      max,
      minutes,
      materials,
      why,
      steps,
      safety,
      alternative,
    ],
    i,
  ) => ({
    id,
    title,
    category,
    icon,
    min,
    max,
    minutes,
    materials,
    why,
    steps,
    safety,
    alternative:
      alternative ||
      "Adapt this together. Demonstrate one step at a time, offer seated support, and accept a look, sound or gesture instead of a movement or word.",
    tone: colors[i % 4],
  }),
);

function optionsFor(p) {
  return playIdeas.filter(
    (item) => item.min <= p.months && item.max >= p.months,
  );
}
export function dayPlay(p, selectedId) {
  const playable = optionsFor(p);
  const selected = playable.find((item) => item.id === selectedId);
  if (selected) return selected;
  const interests = normal(p.child.profile?.interests);
  const minutes = p.low
    ? 3
    : parseInt(p.state.user.preferences?.time, 10) || 15;
  const short = playable.filter((item) => item.minutes <= minutes);
  const pool = short.length ? short : playable;
  const favorite = pool.filter((item) =>
    [item.category, item.id].some((word) => interests.includes(normal(word))),
  );
  const day = Math.floor(stamp(p.today) / oneDay);
  const choices = favorite.length && day % 2 === 0 ? favorite : pool;
  return (
    (p.state.user.demo && pool.find((x) => x.id === "peekaboo")) ||
    choices[day % choices.length] ||
    playIdeas[1]
  );
}

function LogPlay({ p, item, close, choose, alternate }) {
  const [feedback, setFeedback] = useState("Played together");
  const [note, setNote] = useState("");
  const done = p.records.find(
    (r) =>
      r.kind === "activity" && r.data.activity === item.id && has(r, p.today),
  );
  async function log() {
    const result = await p.save("activity", item.title, {
      activity: item.id,
      minutes: item.minutes,
      feedback,
      note: note.trim(),
      category: item.category,
    });
    if (result) {
      p.toast("Playtime logged");
      close();
    }
  }
  return (
    <div className="lib-details">
      <div className="lib-kicker">
        <Glyph icon={item.icon} tone={item.tone} />
        <div>
          <strong>
            {item.category} · {item.minutes} min
          </strong>
          <small>
            {item.min >= 36
              ? Math.floor(item.min / 12) +
                "–" +
                Math.floor(item.max / 12) +
                " years"
              : item.min + "–" + item.max + " months"}{" "}
            · {item.minutes <= 5 ? "Easy" : "Guided"} · With a grown-up
          </small>
        </div>
      </div>
      <p>{item.why}</p>
      <h3>What you’ll need</h3>
      <p>{item.materials}</p>
      <h3>Try it together</h3>
      <ol>
        {item.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="lib-note">
        <strong>Stay close</strong> · {item.safety} Pause if your child needs a
        break.
      </p>
      <h3>Another way to join in</h3>
      <p>{item.alternative}</p>
      {p.months < 24 && <Reference source={playSource} />}
      {p.months < 60 && <Reference source={screen} />}
      {done ? (
        <p className="lib-note">
          <Check size={16} /> Logged today ·{" "}
          {String(done.data.feedback || "Played together")}
        </p>
      ) : (
        canWrite(p) && (
          <>
            <h3>How did it go?</h3>
            <Filter
              options={["Played together", "Loved it", "Try another day"]}
              selected={feedback}
              set={setFeedback}
            />
            <textarea
              aria-label="Playtime note"
              placeholder="Something you noticed (optional)"
              maxLength={500}
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Action onClick={log}>
              <Check size={18} />
              Log playtime
            </Action>
          </>
        )
      )}
      {alternate && (
        <button className="lib-link" onClick={() => choose(alternate)}>
          <ArrowLeftRight size={16} />
          Try {alternate.title}
        </button>
      )}
    </div>
  );
}
export function Development(p) {
  const options = optionsFor(p);
  const [selected, setSelected] = useState(null);
  const [category, setCategory] = useState("All");
  const featured = dayPlay(p);
  const done = unique(
    p.records
      .filter((r) => r.kind === "activity" && has(r, p.today))
      .map((r) => r.data.activity)
      .filter(Boolean),
  );
  const alternate =
    selected && options[(options.indexOf(selected) + 1) % options.length];
  const filtered = options.filter(
    (item) => category === "All" || item.category === category,
  );
  const available =
    category === "All"
      ? filtered.filter((item) => item.id !== featured.id)
      : filtered;
  useEffect(() => {
    setSelected(options.find((item) => item.id === p.focus) || null);
    setCategory("All");
  }, [p.focus, p.child.id, p.months]);
  return (
    <div className="lib">
      <div className="lib-bar">
        <h1>Development</h1>
        <button className="lib-link" onClick={() => p.go("Reports")}>
          <CalendarDays size={17} />
          History
        </button>
      </div>
      <Feature
        src="/play.webp"
        tone="lilac"
        eyebrow={
          (p.low ? "Low energy pick" : "Today’s play") +
          " · " +
          featured.minutes +
          " min"
        }
        title={featured.title}
        text={featured.why}
        action={done.includes(featured.id) ? "Played today" : "Try it together"}
        onClick={() => setSelected(featured)}
      />
      <section className="panel">
        <div className="lib-bar">
          <h2>Play ideas for {p.child.name}</h2>
          <small>Screen-free</small>
        </div>
        <div className="between playFilter">
          <label className="field">
            Type of play
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="All">All activities</option>
              {unique(options.map((item) => item.category)).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <small role="status">
            {available.length} {available.length === 1 ? "idea" : "ideas"}
          </small>
        </div>
        <div className="lib-grid">
          {available.map((item) => (
            <Topic
              key={item.id}
              icon={item.icon}
              tone={item.tone}
              title={item.title}
              meta={item.category + " · " + item.minutes + " min"}
              action={() => setSelected(item)}
              end={
                done.includes(item.id) ? (
                  <Check aria-label="Played today" size={18} />
                ) : null
              }
            />
          ))}
        </div>
        <p className="lib-hint">
          Let {p.child.name} set the pace. A few moments together count. Ages
          and durations are flexible starting points.
        </p>
      </section>
      <div className="lib-grid">
        <section className="panel">
          <Topic
            title="Learning library"
            icon={BookOpen}
            tone="honey"
            meta="Off-screen lessons and Learning Videos"
            action={() => p.go("Learning")}
          />
        </section>
        <section className="panel">
          <Topic
            title="Parenting advice"
            icon={Heart}
            tone="peach"
            meta="Explore everyday situations"
            action={() => p.go("Advice")}
          />
        </section>
      </div>
      {selected && (
        <Modal title={selected.title} onClose={() => setSelected(null)}>
          <div className="lib">
            <LogPlay
              key={selected.id}
              p={p}
              item={selected}
              alternate={alternate}
              close={() => setSelected(null)}
              choose={setSelected}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

// The parent reads or listens, puts the screen away and tries the prompt together.
const lessons = [
  [
    "cloud",
    "A little cloud",
    "Language",
    Wind,
    0,
    42,
    [
      "A little cloud came to visit. It floated past the tree and waved to the birds. Swish! It drifted home again.",
      "Wave your hand slowly as you retell the story. Pause before “swish”.",
      "What sound could the cloud make next?",
      "Follow a sound or expression your child offers, even a very small one.",
    ],
    [
      "एक नन्हा बादल मिलने आया। वह पेड़ के पास से गुज़रा और चिड़ियों को हाथ हिलाया। सर्र! फिर वह घर लौट गया।",
      "कहानी सुनाते हुए धीरे से हाथ हिलाएँ। “सर्र” से पहले रुकें।",
      "अब बादल कैसी आवाज़ करेगा?",
      "बच्चे की किसी भी छोटी आवाज़ या मुस्कान को दोहराएँ।",
    ],
  ],
  [
    "rain",
    "Raindrop rhythm",
    "Music",
    Music,
    0,
    60,
    [
      "Tap, tap, tap. Three drops fell on the roof. The rain stopped to listen. Tap, tap! Two drops answered.",
      "Tap softly on your knee in time to the words. Leave a little silence.",
      "What happens during the pause?",
      "Listen together. A look, movement or sound can all be part of the song.",
    ],
    [
      "टप, टप, टप। छत पर तीन बूँदें गिरीं। बारिश रुक कर सुनने लगी। टप, टप! दो बूँदों ने जवाब दिया।",
      "कहानी के साथ अपने घुटने पर धीरे से थपकी दें। फिर कुछ पल रुकें।",
      "रुकने पर क्या होता है?",
      "साथ में सुनें। नज़र, हलचल या आवाज़ को भी गाने का हिस्सा बनाएँ।",
    ],
  ],
  [
    "bird",
    "Good morning, bird",
    "Nature",
    Leaf,
    0,
    60,
    [
      "A bird bobbed on a branch. The wind shook the leaves. The bird dipped its head as if to say good morning.",
      "Find a tree you can see from a safe spot. Point to one moving leaf.",
      "What else is moving?",
      "Name one thing you notice. Go slowly and let your child look elsewhere.",
    ],
    [
      "एक चिड़िया डाल पर बैठी थी। हवा चली तो पत्ते हिले। चिड़िया ने सिर झुका कर कहा, नमस्ते।",
      "सुरक्षित जगह से कोई पेड़ देखें। एक हिलते पत्ते की ओर इशारा करें।",
      "और क्या हिल रहा है?",
      "जो दिखे उसका नाम लें। बच्चे को अपनी मर्ज़ी से देखने दें।",
    ],
  ],
  [
    "hello",
    "A tiny hello",
    "Communication",
    Hand,
    0,
    36,
    [
      "Dadi walked in and waved. A little hand wiggled. Dadi smiled. Two hellos, and neither needed words.",
      "Greet your child in two languages you use at home. Pause between greetings.",
      "Which greeting did they notice?",
      "Follow their gaze. There is no need for a particular response.",
    ],
    [
      "दादी आईं और उन्होंने हाथ हिलाया। एक नन्हा हाथ भी हिला। दादी मुस्कुराईं। दोनों ने बिना बोले नमस्ते कहा।",
      "घर की दो भाषाओं में बच्चे को नमस्ते कहें। बीच में थोड़ा रुकें।",
      "किस नमस्ते पर ध्यान गया?",
      "बच्चे की नज़र का साथ दें। किसी खास जवाब की ज़रूरत नहीं।",
    ],
  ],
  [
    "steps",
    "Counting toes",
    "Mathematics",
    Footprints,
    3,
    48,
    [
      "One toe peeks out. Two toes peek out. The rest are hiding. Here they all are!",
      "Count two of your own toes slowly and wiggle each one.",
      "How many toes did we count?",
      "Repeat “one, two” in another home language. Babies can just watch and listen.",
    ],
    [
      "एक उँगली दिखी। दो उँगलियाँ दिखीं। बाकी कहाँ हैं? अरे, यहाँ रहीं!",
      "अपने पैर की दो उँगलियाँ धीरे से गिनें और हिलाएँ।",
      "हमने कितनी उँगलियाँ गिनीं?",
      "घर की दूसरी भाषा में भी एक, दो कहें। शिशु केवल देख और सुन सकता है।",
    ],
  ],
  [
    "mood",
    "The quiet kitten",
    "Emotional intelligence",
    Heart,
    6,
    72,
    [
      "The kitten curled up when it heard thunder. A friend sat nearby. They listened to the rain together.",
      "Tell the story in a calm voice and name one feeling.",
      "How might the kitten feel?",
      "Try “Maybe the kitten wants a quiet moment.” An older child can suggest another possibility.",
    ],
    [
      "बादल गरजे तो बिल्ली का बच्चा सिमट गया। उसका दोस्त पास बैठ गया। दोनों ने मिलकर बारिश सुनी।",
      "शांत आवाज़ में कहानी कहें और एक भावना का नाम लें।",
      "बिल्ली के बच्चे को कैसा लगा होगा?",
      "कहें, शायद उसे थोड़ा सुकून चाहिए। बड़े बच्चे से उसकी राय पूछें।",
    ],
  ],
  [
    "shapes",
    "An invisible painting",
    "Creativity",
    Sparkles,
    6,
    96,
    [
      "A finger drew circles in the air. One circle became a moon. Two more became wheels. The moon went for a ride.",
      "Draw a slow circle in the air, away from your child’s face.",
      "What could that circle become?",
      "Follow a glance or a gesture. With an older child, invent a new ending together.",
    ],
    [
      "एक उँगली ने हवा में गोले बनाए। एक गोला चाँद बना। दो और गोले पहिए बने। चाँद सैर पर निकल गया।",
      "बच्चे के चेहरे से दूर हवा में धीरे से एक गोला बनाएँ।",
      "वह गोला क्या बन सकता है?",
      "बच्चे के इशारे पर ध्यान दें। बड़े बच्चे के साथ कहानी का नया अंत बनाएँ।",
    ],
  ],
  [
    "shadow",
    "A moving shadow",
    "Science",
    Eye,
    18,
    144,
    [
      "A hand moved across the wall. Its shadow followed. One finger waved and a shadow waved back.",
      "In a room with a lit wall, make a hand shadow. Keep lamps out of reach.",
      "What changes when you move your hand closer to the wall?",
      "Compare shadow sizes together. Your hand blocks some of the light.",
    ],
    [
      "एक हाथ दीवार के सामने हिला। उसकी परछाईं भी हिली। उँगली ने हाथ हिलाया तो परछाईं ने भी जवाब दिया।",
      "रोशनी वाली दीवार पर हाथ की परछाईं बनाएँ। दीपक को पहुँच से दूर रखें।",
      "हाथ दीवार के पास लाने पर क्या बदलता है?",
      "परछाईं का आकार देखें। हाथ कुछ रोशनी रोकता है।",
    ],
  ],
  [
    "laundry",
    "Laundry helpers",
    "Practical life",
    Home,
    24,
    108,
    [
      "Two clean towels were waiting to be put away. One belonged in the kitchen, the other in the bathroom.",
      "Sort clean towels together on a clear floor, away from appliances.",
      "Where does each towel go?",
      "Ask for a reason, then put one towel away together. Keep fabric clear of faces.",
    ],
    [
      "दो साफ़ तौलिए रखने थे। एक रसोई में जाता था और दूसरा स्नानघर में।",
      "मशीनों से दूर साफ़ फ़र्श पर तौलिए अलग करें।",
      "कौन सा तौलिया कहाँ जाएगा?",
      "कारण पूछें और एक तौलिया साथ रखें। कपड़ा चेहरे से दूर रखें।",
    ],
  ],
  [
    "moon",
    "Moon journal",
    "Space",
    Star,
    36,
    240,
    [
      "The moon looked round one night. Later it seemed to be a sliver. A family began a paper journal.",
      "Look for the moon after dark from a safe indoor spot. Draw what you see.",
      "Will the shape look the same next week?",
      "Compare your drawings. The sunlit part we can see from Earth changes as the Moon orbits Earth.",
    ],
    [
      "एक रात चाँद गोल था। कुछ दिन बाद वह पतला दिखा। परिवार ने उसकी तस्वीरें बनानी शुरू कीं।",
      "अँधेरा होने पर घर के अंदर किसी सुरक्षित जगह से चाँद देखें और उसका चित्र बनाएँ।",
      "क्या अगले हफ़्ते भी आकार वैसा ही होगा?",
      "चित्रों की तुलना करें। पृथ्वी के चारों ओर चाँद के घूमने से हमें उसका अलग-अलग रोशन हिस्सा दिखता है।",
    ],
  ],
  [
    "pattern",
    "A secret pattern",
    "Logical thinking",
    Music,
    36,
    240,
    [
      "Clap, tap, tap. Clap, tap, tap. A pattern can be heard as well as seen.",
      "Repeat the sounds softly, then leave out the next one.",
      "Which sound comes next?",
      "A clap begins the pattern. Take turns inventing a harder one.",
    ],
    [
      "ताली, थपकी, थपकी। ताली, थपकी, थपकी। पैटर्न हम सुन भी सकते हैं।",
      "आवाज़ों को धीरे से दोहराएँ और अगली आवाज़ छोड़ दें।",
      "अगली आवाज़ कौन सी है?",
      "पैटर्न ताली से शुरू होता है। बारी-बारी से नया पैटर्न बनाएँ।",
    ],
  ],
  [
    "help",
    "Who can help?",
    "Personal safety",
    ShieldCheck,
    48,
    240,
    [
      "A visitor wanted a hug. Ira wanted to wave instead. Her family waved back.",
      "Practise saying no to an unwanted hug. Name trusted adults who can help.",
      "Can you say no to a relative?",
      "Yes. Your body belongs to you. Tell a trusted adult about anything that feels unsafe. It is never your fault.",
    ],
    [
      "एक मेहमान गले मिलना चाहते थे। इरा ने हाथ हिलाना चुना। परिवार ने भी हाथ हिलाया।",
      "मन न हो तो गले मिलने से मना करने का अभ्यास करें। भरोसेमंद बड़ों के नाम लें।",
      "क्या रिश्तेदार को मना कर सकते हैं?",
      "हाँ। आपका शरीर आपका है। असुरक्षित लगे तो भरोसेमंद बड़े को बताएँ। इसमें आपकी गलती नहीं है।",
    ],
  ],
  [
    "travels",
    "A letter’s journey",
    "General knowledge",
    BookOpen,
    48,
    240,
    [
      "A postcard set out from a postbox. It travelled to another city and reached a friend’s front door.",
      "Draw a route with three stops between imaginary towns.",
      "What helps a postal worker find the destination?",
      "An address and a postal code. Invent both for your pretend town.",
    ],
    [
      "एक पोस्टकार्ड डाकपेटी से चला। दूसरे शहर पहुँचकर वह दोस्त के घर के दरवाज़े पर आया।",
      "काल्पनिक शहरों के बीच तीन पड़ाव वाला रास्ता बनाएँ।",
      "डाक पहुँचाने में क्या मदद करता है?",
      "पता और पिन कोड। अपने काल्पनिक शहर के लिए दोनों बनाएँ।",
    ],
  ],
  [
    "budget",
    "The ₹50 challenge",
    "Financial literacy",
    ShoppingBasket,
    72,
    240,
    [
      "You have ₹50 for pretend shopping. A notebook costs ₹30 and a pencil costs ₹12.",
      "Make a paper receipt. Try adding a ₹10 eraser.",
      "Can all three fit in ₹50?",
      "They cost ₹52 together. What would you change?",
    ],
    [
      "खेल में खरीदारी के लिए ₹50 हैं। कॉपी ₹30 की है और पेंसिल ₹12 की।",
      "कागज़ पर बिल लिखें। ₹10 का रबड़ भी जोड़ें।",
      "क्या तीनों ₹50 में आएँगे?",
      "तीनों के लिए ₹52 चाहिए। आप क्या बदलेंगे?",
    ],
  ],
  [
    "privacy",
    "The mystery message",
    "Digital literacy",
    MessageCircle,
    72,
    240,
    [
      "A stranger offers a game prize in exchange for a home address.",
      "Practise a pause before replying. Imagine showing the message to someone you trust.",
      "Should you send the address?",
      "No. Keep personal details private and ask a trusted adult for help reporting the message.",
    ],
    [
      "एक अनजान व्यक्ति घर का पता भेजने पर इनाम देने की बात करता है।",
      "जवाब देने से पहले रुकें। सोचें कि किस भरोसेमंद बड़े को संदेश दिखा सकते हैं।",
      "क्या पता भेजना चाहिए?",
      "नहीं। निजी जानकारी न दें और रिपोर्ट करने में भरोसेमंद बड़े की मदद लें।",
    ],
  ],
].map(([id, title, category, icon, min, max, en, hi], i) => ({
  id,
  title,
  category,
  icon,
  min,
  max,
  en,
  hi,
  tone: colors[i % 4],
}));
function ScreenGuide({ months }) {
  if (months >= 60)
    return (
      <p className="lib-hint">
        These activities are designed for time together away from a screen.
      </p>
    );
  return (
    <div className="lib-hint">
      <p>
        {months < 24
          ? "WHO recommends avoiding sedentary screen time under age two. Read the activity yourself, then put the phone aside."
          : "WHO recommends at most an hour of sedentary screen time a day at ages two to four, and less when possible. Try this activity away from the screen."}
      </p>
      <Reference source={screen} />
    </div>
  );
}
function Lesson({ p, item, done, close }) {
  const [language, setLanguage] = useState(
    p.state.user.preferences?.language === "Hindi" ? "हिन्दी" : "English",
  );
  const hi = language === "हिन्दी";
  const [story, game, question, hint] = hi ? item.hi : item.en;
  const [reveal, setReveal] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const utterance = useRef(null);
  useEffect(
    () => () => {
      if (utterance.current) {
        utterance.current.onend = null;
        utterance.current.onerror = null;
        window.speechSynthesis?.cancel();
      }
    },
    [language],
  );
  const canSpeak =
    typeof window !== "undefined" &&
    window.speechSynthesis &&
    window.SpeechSynthesisUtterance;
  function read() {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const line = (utterance.current = new SpeechSynthesisUtterance(story));
    line.lang = hi ? "hi-IN" : "en-IN";
    line.rate = 0.85;
    line.onend = () => setSpeaking(false);
    line.onerror = (event) => {
      setSpeaking(false);
      if (!["canceled", "interrupted"].includes(event.error))
        p.toast("This voice is unavailable. Read aloud instead.");
    };
    window.speechSynthesis.speak(line);
    setSpeaking(true);
  }
  async function log() {
    const result = await p.save("lesson", item.title, {
      lesson: item.id,
      language,
      category: item.category,
    });
    if (result) {
      p.toast("Lesson saved");
      close();
    }
  }
  return (
    <div className="lib-details">
      <Filter
        options={["English", "हिन्दी"]}
        selected={language}
        set={setLanguage}
      />
      <article lang={hi ? "hi" : "en"} className="lib-sheet">
        <div className="lib-print">
          <h1>{item.title}</h1>
          <p>Nurtora · {item.category}</p>
        </div>
        <p className="lib-story">“{story}”</p>
        {canSpeak && (
          <button className="lib-link" onClick={read}>
            <Volume2 size={18} />
            {speaking ? "Stop audio" : "Listen to the story"}
          </button>
        )}
        <h3>{hi ? "साथ में खेलें" : "Play together"}</h3>
        <p>{game}</p>
        <h3>{question}</h3>
        <button
          className="lib-link"
          aria-expanded={reveal}
          onClick={() => setReveal(!reveal)}
        >
          {reveal ? "Hide" : "Show"}{" "}
          {p.months < 36 ? "parent prompt" : "one answer"}
        </button>
        {reveal && <p>{hint}</p>}
        <div className="lib-print">
          <h3>
            {hi ? "जो देखा वह बनाएँ या लिखें" : "Draw or write what you noticed"}
          </h3>
          <div className="lib-space" />
        </div>
      </article>
      {item.id === "help" && <Reference source={bodySource} />}
      {item.id === "privacy" && <Reference source={onlineSource} />}
      {item.id === "moon" && (
        <Reference
          source={[
            "NASA · phases of the Moon",
            "https://science.nasa.gov/resource/phases-of-the-moon-2/",
          ]}
        />
      )}
      <button className="lib-link" onClick={() => window.print()}>
        <Printer size={17} />
        Print worksheet
      </button>
      {done ? (
        <p className="lib-note">Recorded today</p>
      ) : (
        canWrite(p) && (
          <Action onClick={log}>
            <Check size={17} />
            Mark as done
          </Action>
        )
      )}
    </div>
  );
}
export function Learning(p) {
  const [item, setItem] = useState(null);
  const [query, setQuery] = useState("");
  const offered = lessons.filter((l) => l.min <= p.months && l.max >= p.months);
  const completed = p.records.filter((r) => r.kind === "lesson");
  const explored = offered.filter((l) =>
    completed.some((r) => r.data.lesson === l.id),
  );
  const fresh = offered.filter((l) => !explored.includes(l));
  const next =
    fresh.find((l) =>
      normal(p.child.profile.interests).includes(normal(l.category)),
    ) ||
    fresh[0] ||
    offered[0];
  useEffect(() => {
    setItem(offered.find((l) => l.id === p.focus) || null);
  }, [p.focus, p.child.id, p.months]);
  return (
    <div className="lib">
      <div className="lib-bar">
        <h1>Learning library</h1>
        <button className="lib-link" onClick={() => p.go("Development")}>
          <Sprout size={17} />
          Play ideas
        </button>
      </div>
      <VideoPreferences ctx={p} />
      {next && (
        <Feature
          src="/book.webp"
          tone="sage"
          eyebrow={"Next for " + p.child.name + " · " + next.category}
          title={next.title}
          text={next.en[0]}
          action="Open lesson"
          onClick={() => setItem(next)}
        />
      )}
      <section className="panel">
        <div className="lib-bar">
          <h2>Explore together</h2>
          <small>{explored.length} explored</small>
        </div>
        <SearchField
          value={query}
          set={setQuery}
          placeholder="Search stories and subjects"
        />
        <div className="lib-grid">
          {offered
            .filter((l) =>
              normal([l.title, l.category, ...l.en, ...l.hi]).includes(
                normal(query),
              ),
            )
            .map((l) => (
              <Topic
                key={l.id}
                icon={l.icon}
                title={l.title}
                meta={l.category + " · English / हिन्दी"}
                tone={l.tone}
                action={() => setItem(l)}
                end={
                  explored.includes(l) ? (
                    <Check aria-label="Explored" size={18} />
                  ) : null
                }
              />
            ))}
        </div>
        {query &&
          !offered.some((l) =>
            normal([l.title, l.category, ...l.en, ...l.hi]).includes(
              normal(query),
            ),
          ) && (
            <p>No matching lessons for this age. Try a different subject.</p>
          )}
        <ScreenGuide months={p.months} />
      </section>
      {item && (
        <Modal title={item.title} onClose={() => setItem(null)}>
          <div className="lib">
            <Lesson
              p={p}
              item={item}
              done={completed.some(
                (r) => r.data.lesson === item.id && has(r, p.today),
              )}
              close={() => setItem(null)}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

const bodySource = [
  "NSPCC · body safety",
  "https://www.nspcc.org.uk/advice-for-families/pants-underwear-rule/",
];
const onlineSource = [
  "UNICEF · online experiences",
  unicef + "child-care/supporting-child-negative-online-experience",
];
const helpIndia = [
  "India · Ministry of Women and Child Development",
  "https://wcd.gov.in/public/child/child-helpline",
];
const calm = [
  "UNICEF · managing your own stress",
  "https://www.unicef.org/asia-pacific/place-for-parents/stay-calm-stressful-parenting-moments",
];
const guides = [
  [
    "voice",
    "Conversations before words",
    "Communication",
    0,
    Ear,
    /babbl|talk|coo|words|speak|voice/,
    "Your baby makes a sound while you are folding laundry.",
    "Pause, turn towards them and copy the sound. Give them time to answer in any way.",
    "Drowning out a quiet sound with a stream of questions.",
    "A pause can leave room for a look, a movement or a sound.",
    "I heard you. Ba-ba! Shall we do it again?",
    talkSource,
  ],
  [
    "interest",
    "Follow their gaze",
    "Encouraging curiosity",
    0,
    Eye,
    /explore|curiou|interest|gaze|stare/,
    "A moving shadow catches your baby’s attention during play.",
    "Notice what they are looking at. Name it once and describe one thing it does.",
    "Moving their head or repeatedly pulling their attention back to a toy.",
    "Following their lead may draw out a moment of shared interest.",
    "Look at that shadow. It’s moving across the wall.",
    playSource,
  ],
  [
    "feelings",
    "When a new face feels like too much",
    "Emotional regulation",
    0,
    Heart,
    /anxio|upset|cry|cries|scared|stranger/,
    "Your baby turns away as a visitor reaches out.",
    "Stay close, speak softly and give them time to watch from your arms.",
    "Insisting on a greeting or passing a distressed baby around.",
    "A familiar presence may make a new situation more manageable.",
    "You can stay here with me. We can wave from here.",
    talkSource,
  ],
  [
    "anger",
    "A pause before you react",
    "Managing parental anger",
    0,
    Wind,
    /my anger|lose my temper|frustrated|yell|shout|snap|burnout/,
    "You hear your own voice getting louder.",
    "Check everyone is safe. Slow down, take a breath and ask a trusted adult to step in if needed. Apologise after shouting.",
    "Blaming a child for your reaction. Never hit or shake a child.",
    "Pausing can create space to choose calmer words.",
    "I raised my voice. That wasn’t okay. I’m going to try again more gently.",
    calm,
  ],
  [
    "screen",
    "Ending screen time",
    "Screen habits",
    0,
    Clock,
    /screen|phone|tv|video|tablet|cartoon/,
    "Everyone is looking at a screen as dinner starts.",
    "Put your device away first. Offer a familiar song or a shared story. With older children, agree on a stopping point in advance.",
    "Taking the device away abruptly as a punishment for unrelated behaviour.",
    "A predictable transition may make it easier to switch activities.",
    "I’m putting my phone away. Shall we sing while we get ready?",
    older,
  ],
  [
    "confidence",
    "Notice small efforts",
    "Building confidence",
    6,
    Sprout,
    /confidence|try|fail|effort|shy/,
    "Your child keeps trying to reach a toy.",
    "Keep the toy safely within easy reach. Describe what you noticed and allow a break.",
    "Comparing with another child or insisting they finish.",
    "Specific encouragement recognises effort without turning play into a test.",
    "You reached with both hands. I saw how carefully you tried.",
    young,
  ],
  [
    "independent",
    "A choice that fits",
    "Independence",
    9,
    Leaf,
    /independen|choice|myself|dress/,
    "Getting dressed has turned into a struggle.",
    "Offer two suitable shirts and allow time for a gesture. Help as needed.",
    "Offering a choice that you cannot honour.",
    "A manageable choice may make a routine feel more collaborative.",
    "Would you like the yellow one or the blue one?",
    young,
  ],
  [
    "discipline",
    "Say what to do next",
    "Positive discipline",
    12,
    MessageCircle,
    /disciplin|listen|refus|no!|obey|punish/,
    "Toys are still on the floor when it’s time to tidy up.",
    "Make the first step specific, show it and help with one toy at a time.",
    "Using labels like “lazy” or shouting a long list of instructions.",
    "One concrete action may be easier to follow than a general demand.",
    "I’ll put the car away. Can you put the ball in the basket?",
    positive,
  ],
  [
    "limits",
    "Hold a limit kindly",
    "Healthy boundaries",
    12,
    Hand,
    /boundar|limit|saying no|wants/,
    "Your toddler wants another story when you have agreed to finish.",
    "Acknowledge the wish. Hold the limit and offer one small choice within it.",
    "Making a threat you cannot follow through on.",
    "Predictable limits can help a child understand the routine over time.",
    "You liked that story. We’re finished for tonight. Which song shall we sing?",
    positive,
  ],
  [
    "tantrum",
    "When leaving the park is hard",
    "Handling tantrums",
    12,
    Waves,
    /tantrum|meltdown|park|scream|crying/,
    "Your toddler is crying because it’s time to leave the park.",
    "Move away from hazards together. Stay close, use few words and save the longer conversation for later.",
    "Trying to reason through a long explanation at the peak of distress.",
    "A calm voice may help your child settle enough to take the next step.",
    "You wanted to play longer. I’m here. It’s time to go home.",
    [
      "UNICEF India · tantrums",
      "https://www.unicef.org/india/parentingtips/handling-temper-tantrums",
    ],
  ],
  [
    "hitting",
    "Keep everyone safe",
    "Dealing with aggression",
    12,
    Hand,
    /hit|biting|push|aggress|kick/,
    "One child pushes another over a toy.",
    "Separate the children safely. Check for injury, then model a gentle way to ask for a turn.",
    "Hitting back or shaming a child in front of others.",
    "A clear safety boundary and a replacement phrase can give children another way to respond.",
    "I won’t let you push. Let’s give each other space. I can help you ask for a turn.",
    young,
  ],
  [
    "sibling",
    "Room for an older sibling",
    "Sibling relationships",
    18,
    Home,
    /sibling|brother|sister|jealous|new baby/,
    "Your older child wants to be held while you are feeding the baby.",
    "Acknowledge both needs. Plan a brief one-to-one moment and follow through.",
    "Making the older child responsible for the baby.",
    "A reliable moment of attention may ease some of the uncertainty.",
    "You want a cuddle too. Sit next to me now, and after this feed we’ll read your book.",
    [
      "UNICEF · a new sibling",
      unicef + "child-care/preparing-for-a-new-sibling",
    ],
  ],
  [
    "body",
    "A hug is a choice",
    "Body safety",
    48,
    ShieldCheck,
    /consent|touch|private parts|body|hug/,
    "A relative asks for a hug and your child says no.",
    "Respect the no. Explain that they can tell a trusted adult about unwanted contact. Take disclosures seriously and seek appropriate local protection immediately.",
    "Forcing physical affection or blaming a child for someone else’s actions.",
    "Honouring a boundary can show that their voice matters.",
    "You can wave or say hello instead. You can always tell me if something worries you.",
    bodySource,
  ],
  [
    "bullying",
    "Listen without blame",
    "Bullying prevention",
    60,
    Heart,
    /bully|bullied|teas|exclude/,
    "Your child says classmates keep calling them names.",
    "Listen in private, reassure them and agree on a safe adult to contact at school. Keep a factual record and follow up.",
    "Telling them to fight back or manage this alone.",
    "A shared plan may help them feel supported when asking for help.",
    "I believe you. This isn’t your fault. We’ll find help together.",
    ["UNICEF · bullying", unicef + "child-care/bullying"],
  ],
  [
    "exam",
    "A difficult result",
    "Academic pressure",
    72,
    BookOpen,
    /exam|marks|grade|academic|result|homework/,
    "A disappointing mark has made your child reluctant to talk about school.",
    "Ask how they feel before discussing results. Let them choose one change to try.",
    "Comparing marks with a friend or sibling.",
    "Separating a result from a child’s worth may make it easier to discuss what was hard.",
    "That sounds disappointing. Would you like a break, or help with one difficult question?",
    older,
  ],
  [
    "online",
    "An upsetting message",
    "Online safety",
    72,
    ShieldCheck,
    /online|internet|chat|message|social media/,
    "A child shows you an upsetting online message.",
    "Thank them for telling you. Avoid replying to the sender. Work together to block and report the account and seek local help for threats.",
    "Automatically punishing your child for coming to you.",
    "A supportive response may make future conversations about safety easier.",
    "I’m glad you told me. Let’s work out what we can do safely.",
    onlineSource,
  ],
  [
    "teen",
    "Listening before fixing",
    "Teenage communication",
    132,
    MessageCircle,
    /teen|privacy|friend|adolescen/,
    "Your teenager mentions a painful disagreement with a friend.",
    "Reflect what you heard. Ask if they want advice, space or company.",
    "Solving the disagreement for them before listening.",
    "Asking permission to help can leave room for their own decisions.",
    "That sounds rough. Would you like me to listen, or think through some options with you?",
    [
      "UNICEF · teen communication",
      unicef + "child-care/11-tips-communicating-your-teen",
    ],
  ],
].map(
  (
    [
      id,
      title,
      category,
      min,
      icon,
      keywords,
      situation,
      action,
      avoid,
      effect,
      line,
      source,
    ],
    i,
  ) => ({
    id,
    title,
    category,
    min,
    icon,
    keywords,
    situation,
    action,
    avoid,
    effect,
    line,
    source,
    tone: colors[i % 4],
  }),
);

function Practice({ p, guide }) {
  const [situation, setSituation] = useState(guide?.situation || "");
  const [selected, select] = useState(guide);
  const [option, choose] = useState("");
  const [checked, check] = useState(Boolean(guide));
  const emergency =
    /danger|abuse|suicid|bleed|chok|breath|poison|hurt|injur|kill|overdose|unconscious|seizure|violence|sexual|self.harm|दुर्व्यवहार|खतरा|चोट|ज़हर|साँस/i.test(
      situation,
    );
  const report =
    /\bfever\b|rash|health|cough|medicin|tablet dose|vomit|pain|sick|diagnos|बुखार|दवा/i.test(
      situation,
    );
  function find() {
    const ranked = [...guides].sort(
      (a, b) => (b.min <= p.months) - (a.min <= p.months),
    );
    select(
      ranked.find((g) => g.keywords.test(situation.toLowerCase())) || null,
    );
    choose("");
    check(true);
  }
  return (
    <div className="lib-details">
      <p>
        Rehearse an everyday parenting moment. This local exercise matches
        keywords to example situations. It can’t assess danger or predict your
        child’s reaction.
      </p>
      <textarea
        aria-label="Everyday situation"
        rows={3}
        placeholder="My toddler cries when we leave the park…"
        value={situation}
        maxLength={700}
        onChange={(e) => {
          setSituation(e.target.value);
          check(false);
          choose("");
        }}
      />
      {emergency || report ? (
        <div className="lib-note">
          For immediate danger, contact local emergency services now. In India
          call <a href="tel:112">112</a>. For a child in crisis in India, call{" "}
          <a href="tel:1098">1098</a>. Seek qualified professional help for
          health or safety concerns.
          <Reference source={helpIndia} />
        </div>
      ) : (
        <>
          {!checked ? (
            <button className="btn" disabled={!situation.trim()} onClick={find}>
              Explore responses
            </button>
          ) : (
            <>
              <label>
                {selected
                  ? "Choose the closest example"
                  : "No clear match. Pick a topic."}
                <select
                  value={selected?.id || ""}
                  onChange={(e) => {
                    select(guides.find((g) => g.id === e.target.value));
                    choose("");
                  }}
                >
                  <option value="">Choose a topic</option>
                  {guides.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.category}
                    </option>
                  ))}
                </select>
              </label>
              {selected && (
                <>
                  <p className="lib-note">{selected.situation}</p>
                  <h3>Which response would you try?</h3>
                  <Filter
                    options={[
                      "Offer a next step",
                      "Listen first",
                      "Rush to respond",
                    ]}
                    selected={option}
                    set={choose}
                  />
                  {option && (
                    <div aria-live="polite">
                      <h3>One possible outcome</h3>
                      {option === "Offer a next step" ? (
                        <>
                          <p>
                            {selected.action} {selected.effect}
                          </p>
                          <p className="lib-story">“{selected.line}”</p>
                        </>
                      ) : option === "Listen first" ? (
                        <p>
                          Once everyone is safe, pausing to notice a feeling may
                          help you understand what matters. Try reflecting one
                          detail back in your own words before suggesting a
                          solution.
                        </p>
                      ) : (
                        <p>
                          A rushed reaction can leave less room for your child’s
                          perspective. One pitfall to avoid is{" "}
                          {selected.avoid[0].toLowerCase() +
                            selected.avoid.slice(1)}
                        </p>
                      )}
                    </div>
                  )}
                  <Reference source={selected.source} />
                  <button
                    className="lib-link"
                    onClick={() =>
                      p.ask(
                        "Help me practise a respectful conversation about " +
                          selected.category.toLowerCase() +
                          ". " +
                          selected.situation,
                      )
                    }
                  >
                    Continue with Nora <ArrowRight size={17} />
                  </button>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
function Article({ p, item, practice }) {
  const saved = p.records.find(
    (r) => r.kind === "tip" && r.data.guide === item.id,
  );
  async function toggle() {
    const result = saved
      ? await p.remove(saved.id)
      : await p.save("tip", item.title, { guide: item.id });
    if (result) p.toast(saved ? "Removed from saved advice" : "Advice saved");
  }
  return (
    <div className="lib-details">
      <div className="lib-bar">
        <strong>{item.category}</strong>
        {canWrite(p, saved) && (
          <Action className="lib-link" onClick={toggle}>
            <Bookmark fill={saved ? "currentColor" : "none"} size={17} />
            {saved ? "Saved" : "Save"}
          </Action>
        )}
      </div>
      <p className="lib-note">{item.situation}</p>
      <h3>What you can try</h3>
      <p>{item.action}</p>
      <h3>Words to borrow</h3>
      <p className="lib-story">“{item.line}”</p>
      <h3>What to avoid</h3>
      <p>{item.avoid}</p>
      <h3>Why this might help</h3>
      <p>{item.effect}</p>
      {item.id === "screen" && <ScreenGuide months={p.months} />}
      <Reference source={item.source} />
      {["body", "anger", "online", "hitting", "bullying"].includes(item.id) && (
        <div className="lib-note">
          In India, call <a href="tel:112">112</a> for immediate danger or{" "}
          <a href="tel:1098">1098</a> for a child in crisis.
          <Reference source={helpIndia} />
        </div>
      )}
      <button className="btn" onClick={practice}>
        Practise a response <ArrowRight size={17} />
      </button>
    </div>
  );
}
export function Advice(p) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("All topics");
  const [item, setItem] = useState(null);
  const [practice, show] = useState(p.focus === "practice");
  const ordered = [...guides].sort(
    (a, b) => (b.min <= p.months) - (a.min <= p.months),
  );
  const results = ordered.filter(
    (g) =>
      normal([g.title, g.category, g.situation, g.action]).includes(
        normal(query),
      ) &&
      (topic === "All topics" ||
        (topic === "Saved"
          ? p.records.some((r) => r.kind === "tip" && r.data.guide === g.id)
          : g.min <= p.months)),
  );
  const close = () => {
    setItem(null);
    show(false);
  };
  return (
    <div className="lib">
      <div className="lib-bar">
        <h1>Parenting advice</h1>
        <button className="lib-link" onClick={() => p.go("Myth checker")}>
          <ShieldCheck size={17} />
          Myth checker
        </button>
      </div>
      <Feature
        src="/birds.webp"
        tone="peach"
        eyebrow="Conversation practice"
        title="What could I say?"
        text="Try a few ways to respond to a tricky moment and see how each might feel."
        action="Practise a response"
        onClick={() => show(true)}
      />
      <section className="panel">
        <h2>Everyday situations</h2>
        <SearchField
          value={query}
          set={setQuery}
          placeholder="Search advice by topic or situation"
        />
        <Filter
          options={["All topics", "For this age", "Saved"]}
          selected={topic}
          set={setTopic}
        />
        {!results.length && (
          <p className="muted">
            {topic === "Saved" && !query
              ? "Open a topic and save it to revisit here."
              : "Try a different search or browse all topics."}
          </p>
        )}
        <div className="lib-grid">
          {results.map((g) => (
            <Topic
              icon={g.icon}
              key={g.id}
              title={g.title}
              meta={
                g.category +
                " · " +
                (g.min === 0
                  ? "All ages"
                  : g.min < 24
                    ? g.min + "m+"
                    : Math.floor(g.min / 12) + "y+")
              }
              tone={g.tone}
              action={() => setItem(g)}
            />
          ))}
        </div>
      </section>
      {(item || practice) && (
        <Modal
          key={practice ? "practice" : "guide"}
          title={practice ? "Conversation practice" : item.title}
          onClose={close}
        >
          <div className="lib">
            {practice ? (
              <Practice p={p} guide={item} />
            ) : (
              <Article p={p} item={item} practice={() => show(true)} />
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
