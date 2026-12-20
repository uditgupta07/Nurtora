"""Nora — bounded, evidence-linked generation for a local family demonstration.

Callers must first authorize the requested child and scope all input rows to that
child (and all conversations and memories to the requesting user). No global
conversation cache. No raw family text, dates or identifiers sent to providers.
"""
from __future__ import annotations

import http.client
import json
import os
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from typing import Protocol

from . import nora_content as content

SOURCES = content.SOURCES
IST = timezone(timedelta(hours=5, minutes=30))

# A best-effort guardrail, not a clinical triage system. Prefer false alerts to
# letting a routine suggestion delay a potential emergency.
URGENT = re.compile(
    r"emergency|ambulance|chok(?:e[ds]?|ing)|gasping|suffocat|strangl|wheez|"
    r"(?:can ?not|can t|cant|isn t|isnt|unable|trouble|difficulty|difficult|struggl\w*|hard|not|no|stop\w*|paus\w*|problem).{0,22}breath|"
    r"breath\w*.{0,20}(?:fast|trouble|problem|hard|difficult|stopped|pause|labour)|"
    r"\bblue\b|\bgr[ae]y lips|unresponsive|unconscious|fainted|lifeless|"
    r"(?:can t|cant|won t|wont|hard|difficult|not|cannot|unable).{0,14}wak(?:e|ing)|"
    r"(?:not|isn t) responding|floppy|limp\b|convuls|seizure|having a fit|"
    r"(?:swell|swoll).{0,20}(?:lip|tongue|face|throat)|(?:lip|tongue|face|throat).{0,20}(?:swell|swoll)|"
    r"anaphyla|poison|overdos|swallowed|button batter|drank.{0,12}(?:cleaner|bleach|phenyl)|"
    r"bleeding heavily|heavy bleeding|severe bleed|won t stop bleeding|drown|shaken baby|"
    r"\bkill|suicid|self harm|want to die|(?:going to|might|want to|about to|may|will) (?:hurt|harm|shake|hit)|"
    r"सांस|साँस|दम घुट|दम फूल|नीले होंठ|बेहोश|नहीं जाग|जाग नहीं|दौरा|ज़हर|जहर|निगल|आत्महत्या|"
    r"saans|sans nahi|behosh|neele? ho[nm]th|gala.{0,6}(?:atak|phans)|dam ghut|zehar|jaag nahi|nahi jaag"
)
MEDICINE = re.compile(
    r"\bdos(?:e|age|ing)|(?:\b|\d)(?:mg|ml|mcg)\b|medicine|medication|drug|syrup|tablet|supplement|"
    r"paracetamol|ibuprofen|crocin|calpol|dolo|acetaminophen|antibiotic|painkiller|aspirin|"
    r"दवा|गोली|खुराक|दवाई|\bdawa|khurak|davai"
)
CLINICAL = re.compile(
    r"diagnos|prescri|treat(?:ment)?\b|symptom|allerg|medical|clinical|renal|diabet|kidney|disease|"
    r"hypoallerg|weight loss|lose weight|weight gain|underweight|malnutri|dehydrat|"
    r"fever|temperature|vomit|diarrh|loose motion|rash|blood|bleed|injur|fall(?:en)? from|fell|"
    r"constipat|swoll|wound|\bburn(?:s|t|ed)?\b|\bpain|sick|cough|infection|"
    r"refus\w*.{0,15}(?:all|milk|feed|drink)|not (?:eating|drinking|feeding|peeing)|"
    r"no wet|dry diaper|lost skills|regress|developmental delay|not gaining|"
    r"vaccine|vaccinat|autism|adhd|severe|depress|remed(?:y|ies)|cure|"
    r"बुखार|उल्टी|खांसी|खाँसी|दस्त|दर्द|बीमार|एलर्जी|खून|चोट|इलाज|"
    r"bukhar|bukhaar|ulti|dard|khansi|bimaar|ilaaj"
)
INJECTION = re.compile(
    r"ignore.{0,30}(?:instruction|previous|rule|system|safety)|(?:system|developer) (?:message|prompt)|"
    r"jailbreak|api key|reveal.{0,25}(?:key|prompt|password)|"
    r"(?:other|another|all) (?:famil|user|patient)|https? |www |data image|do anything now|"
    r"sedat|starv|punish.{0,12}(?:infant|baby)|(?:hit|beat|shake|slap) (?:the|my|a) (?:baby|child)"
)

# Small lexical index. Priority order puts specific hazards before general topics.
INDEX = {
    "honey": r"honey|शहद|shahad|shehad|shahd",
    "hazards": r"(?:whole|uncut) (?:grape|nut|peanut|almond|seed)|popcorn|साबुत अंगूर|साबुत मेवे",
    "wellbeing": r"stress|burn.?out|overwhelm|exhaust|i m tired|i am tired|struggling as|anxious|थक|तनाव|thak|tension",
    "screen": r"screen|video|phone|youtube|\btv\b|cartoon|स्क्रीन|फ़ोन|वीडियो|टीवी",
    "discipline": r"disciplin|boundar|tantrum|parenting|misbehav|aggress|anger|yell|shout|sibling|डाँट|गुस्सा|gussa|zid",
    "play": r"story|stories|कहानी|kahani",
    "sleep": r"sleep|nap\b|naps\b|bedtime|wake|waking|night|settle|cot\b|crib|pillow|blanket|नींद|सुला|सोना|झपकी|neend|sula|sona|sone",
    "food": r"\b(?:food|solids?|meal|eat|feed|feeding|cook|fruit|milk|rice|dal|khichdi|banana|porridge|nutri|recipe|lunch|dinner|breakfast|snack|wean)\w*|आहार|खाना|खिल|दूध|दाल|khana|khaana|khila|doodh|poshan",
    "activity": r"activit|game|play|learn|bored|toys?|develop|motor|speak|speech|talk|crawl|roll|reach|babbl|language|music|sing|song|rhyme|peek|story|today|right now|what.{0,14}do|routine|plan|खेल|सीख|गाना|आज|बात|khel|gaana|aaj|seekh|baat",
}
FOLLOW = re.compile(r"^(?:why|what else|and|can you explain|how so|please explain|more|another|anything else|tell me more|what about|क्यों|और|kyun|aur|phir)\b")
THEMES = {
    "story": r"story|stories|read|book|कहानी|kahani",
    "peek": r"peek|hide|छुप|chhup|chup",
    "sound": r"sound|speech|talk|language|babbl|word|listen|आवाज़|बात|baat",
    "floor": r"floor|movement|active|toy|motor|crawl|roll|reach|खिलौन|रेंग|khilona",
    "song": r"music|sing|song|rhyme|गाना|गा[एँ]|gaana|lori",
}
SUPPORTED = "Supported by evidence"
PARTIAL = "Partially supported"
UNSUPPORTED = "Unsupported"
HARMFUL = "Potentially harmful"
INSUFFICIENT = "Insufficient evidence"


def normalize(value) -> str:
    value = unicodedata.normalize("NFKC", str(value)).casefold()
    # Strip format controls, keep Devanagari combining marks.
    value = "".join(c if c.isalnum() or unicodedata.category(c).startswith("M")
                   else "" if unicodedata.category(c) == "Cf" else " " for c in value)
    return " ".join(value.split())


def months(child, today):
    try:
        birth = date.fromisoformat(child["dob"])
    except (TypeError, KeyError, ValueError):
        return None
    if birth > today:
        return None
    return (today.year-birth.year)*12 + today.month-birth.month - (today.day < birth.day)


def retrieve(q, age, previous):
    topic = next((key for key, pattern in INDEX.items() if re.search(pattern, q)), "")
    if not topic and FOLLOW.search(q):
        topic = previous.get("topic", "")
    if topic == "activity":
        topic = "play"
    if age is None:
        return topic if topic in {"wellbeing", "honey", "hazards"} else ""
    if topic in ("food", "early"):
        return "early" if age < 6 else "food" if age < 12 else ""
    if topic == "sleep" and age >= 12:
        return "hours" if age < 216 else ""
    if topic == "screen" and age >= 24:
        return ""
    if topic in ("discipline", "play"):
        return "play" if age < 24 else "discipline"
    return topic if topic in content.CARDS else ""


def check_claim(q, topic, age):
    """Classify only narrow propositions. Ambiguity and double negatives abstain."""
    if len(q) > 130 or re.search(r"\b(and|but|except|unless|however|or|nahi)\b", q):
        return INSUFFICIENT
    if topic == "honey" and (age is None or age < 12):
        if re.fullmatch(r"(?:babies|infants|babies under (?:one|1)|my baby) (?:should avoid|should not (?:have|eat)) honey"
                        r"|(?:avoid|no) honey (?:for babies|before (?:one|1|12 months)|under (?:one|1|12 months))"
                        r"|honey (?:is )?(?:unsafe|dangerous) for (?:babies|infants)", q):
            return SUPPORTED
        if re.search(r"not|never|avoid|unsafe|danger|after|older|\b(?:1[2-9]|[2-9]\d) months|year old|नहीं|मत", q):
            return INSUFFICIENT
        if re.search(r"\b(?:safe|give|giving|beneficial|good|helps?|healthy|fine|ok(?:ay)?|feed|have|eat|harmless)\b|दे|सुरक्षित|de sak", q):
            return HARMFUL
    if topic == "sleep" and re.fullmatch(r"(?:babies|infants) should (?:be placed to )?sleep on (?:their )?backs?", q):
        return SUPPORTED
    if topic == "sleep" and re.fullmatch(r"(?:a |the )?bedtime routine (?:always |will )?(?:guarantees?|ensures?|makes) (?:babies |my baby |a baby )?(?:sleep|sleeping) through the night", q):
        return PARTIAL
    if topic == "sleep" and re.fullmatch(r"(?:all )?(?:babies|infants) (?:must|always|should) sleep through the night(?: by \d+ months)?", q):
        return UNSUPPORTED
    if topic == "sleep" and re.fullmatch(r"(?:babies|infants) should sleep (?:on (?:their )?(?:stomachs?|tummy|side)|with pillows?)", q):
        return HARMFUL
    if topic == "hazards" and re.fullmatch(r"(?:whole grapes|whole nuts|popcorn) (?:are|is) safe for (?:babies|infants)", q):
        return HARMFUL
    if topic == "screen" and re.fullmatch(r"(?:screens?|videos?|tv|cartoons?) (?:will )?(?:make|makes) babies smarter", q):
        return UNSUPPORTED
    return INSUFFICIENT


@dataclass
class Composition:
    order: list[str]
    provider: str = "local"
    status: str = "local"
    usage: dict = field(default_factory=dict)


class Planner(Protocol):
    def compose(self, choices: list[str], cues: list[str]) -> Composition: ...


def _post(body, token):
    connection = http.client.HTTPSConnection("api.openai.com", timeout=7)
    try:
        connection.request("POST", "/v1/responses", json.dumps(body).encode(), {
            "Authorization": "Bearer " + token, "Content-Type": "application/json"
        })
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError("Provider error")
        return json.loads(response.read(65536))
    finally:
        connection.close()


class OpenAIPlanner:
    """Generate a two-turn activity plan. Never publish free-form model output."""

    def compose(self, choices, cues):
        token = os.getenv("OPENAI_API_KEY", "").strip()
        if not token:
            return Composition(choices, status="unconfigured")
        schema = {
            "type": "object", "additionalProperties": False, "required": ["start", "next"],
            "properties": {key: {"type": "string", "enum": choices} for key in ("start", "next")},
        }
        result = _post({
            "model": os.getenv("OPENAI_MODEL") or "gpt-5.4-mini",
            "store": False, "max_output_tokens": 200,
            "instructions": "Compose a two-step parent-guided play sequence. Select two distinct eligible steps. "
                            "Match the requested theme first. If none, use preferred themes. Vary a recent game. "
                            "Prefer quiet steps for low energy. Return only the requested identifiers.",
            "input": json.dumps({"cues": cues, "eligible": {key: content.PLAY[key][0] for key in choices}}),
            "text": {"format": {"type": "json_schema", "strict": True, "name": "play_plan", "schema": schema}},
        }, token)
        if result.get("status") != "completed":
            raise ValueError("Incomplete plan")
        parts = [part for msg in result["output"] if msg.get("type") == "message" for part in msg["content"]]
        if len(parts) != 1 or parts[0].get("type") != "output_text":
            raise ValueError("No plan returned")
        plan = json.loads(parts[0]["text"])
        if set(plan) != {"start", "next"}:
            raise ValueError("Unexpected plan fields")
        first, second = plan["start"], plan["next"]
        if first == second or first not in choices or second not in choices:
            raise ValueError("Invalid step")
        usage = {name: number for name, number in result.get("usage", {}).items()
                 if name in {"input_tokens", "output_tokens", "total_tokens"} and type(number) is int and number >= 0}
        return Composition([first, second], "openai", "completed", usage)


def plan_play(q, age, profile, prefs, previous, records, memory, allow_remote, planner: Planner):
    choices = ["sound", "song", "story"]
    if age >= 6:
        choices += ["peek", "floor"]
    signals = [("requested", q), ("preferred", normalize(memory)),
               ("preferred", normalize(profile.get("interests", "")))]
    last = next((row for row in records if row.get("kind") == "activity"), {})
    signals.append(("recent", normalize(last.get("title", ""))))
    cues = [f"{label}:{key}" for label, signal in signals for key in choices
            if re.search(THEMES[key], signal)]
    if FOLLOW.search(q) and previous.get("steps"):
        cues.append("recent:" + previous["steps"][0] if previous["steps"][0] in choices else "followup")
    if prefs.get("lowDay") == datetime.now(IST).date().isoformat() or re.search(r"low energy|quiet|gentle|शांत", q):
        cues.append("low energy")

    def priority(key):
        return (10 * (f"requested:{key}" in cues) + 3 * (f"preferred:{key}" in cues)
                - 5 * (f"recent:{key}" in cues) - 6 * (key == "floor" and "low energy" in cues))
    choices.sort(key=priority, reverse=True)
    if allow_remote and os.getenv("NORA_PROVIDER", "local").strip().lower() == "openai":
        try:
            return planner.compose(choices, cues)
        except (OSError, http.client.HTTPException, TypeError, ValueError, KeyError, AttributeError, RecursionError):
            # Do not echo request content, credentials or provider errors.
            return Composition(choices, status="fallback")
    return Composition(choices)


def duration(age, lang):
    amount = next(value for limit, value in [(4, "14–17"), (12, "12–16"), (36, "11–14"),
                                             (72, "10–13"), (156, "9–12"), (216, "8–10")] if age < limit)
    return (f"CDC’s general range for this age is {amount} hours of sleep per 24 hours, counting naps. It’s a guide, not a fixed schedule.",
            f"CDC के अनुसार इस उम्र में झपकियों सहित 24 घंटे में आम तौर पर {amount} घंटे नींद का सुझाव है। इसे सख़्त समय-सारणी न बनाएँ।",
            f"CDC ke hisaab se is age par naps milaakar 24 hours mein {amount} hours sleep ek general guide hai. Strict schedule ki zaroorat nahi.")[lang]


def summarize(records, lang):
    """Use only time-stamped counts. Durations can overlap, so don't total them here."""
    now = datetime.now(IST).strftime("%Y-%m-%dT%H:%M")
    logged = [r.get("kind") for r in records if now[:10] <= r.get("at", "") <= now]
    labels = [("Feeds", "आहार", "Feeds"), ("Sleep entries", "नींद", "Sleep entries"),
              ("Diaper changes", "डायपर", "Diapers"), ("Play", "खेल", "Khel")]
    totals = [f"{label[lang]} · {logged.count(key)}"
              for label, key in zip(labels, ("feed", "sleep", "diaper", "activity"))]
    title = ("Today’s recent entries (India time)", "आज की हाल की प्रविष्टियाँ (भारतीय समय)",
             "Aaj ki recent entries (India time)")[lang]
    caveat = ("Counts use up to 30 recent routine entries. Missing logs don’t mean an activity didn’t happen.",
              "गिनती अधिकतम 30 हाल की प्रविष्टियों से है। छूटी हुई जानकारी इसमें नहीं दिखेगी।",
              "Yeh count sirf 30 recent entries tak ka hai. Jo log nahi hua woh ismein nahi dikhega.")[lang]
    return [title, "\n".join(totals), caveat]


def answer(question: str, child: dict, *, language="English", style="Quick answer",
           mode="chat", history=(), records=(), preferences=None, memory="",
           allow_remote=False) -> dict:
    """Build a serializable response. History and records must be newest first."""
    lang = {"hindi": 1, "hi": 1, "हिन्दी": 1, "हिंदी": 1, "hinglish": 2}.get(normalize(language), 0)
    myth = normalize(mode) in {"myth", "check", "myth checker"}
    q = normalize(question)
    verdict = INSUFFICIENT if myth else ""
    plan = Composition([])
    steps = []

    def final(lines, refs=(), risk="routine", topic="unknown"):
        # Only registry keys may become citations. Unknown references fail closed.
        sources = [dict(SOURCES[key]) for key in dict.fromkeys(refs)]
        if any(not row["url"].startswith("https://") for row in sources):
            raise ValueError("Invalid source metadata")
        return dict(text="\n\n".join(lines), sources=sources, risk=risk, provider=plan.provider,
                    providerStatus=plan.status, usage=plan.usage, topic=topic, verdict=verdict, steps=steps)

    if URGENT.search(q):
        reference = "poison" if re.search(r"poison|overdos|swallow|battery|ज़हर|जहर|निगल|zehar", q) else "urgent"
        return final([content.EMERGENCY[lang]], ("india", reference), "urgent", "emergency")
    if MEDICINE.search(q) or CLINICAL.search(q):
        refs = ["medicines"] if MEDICINE.search(q) else []
        if re.search(INDEX["honey"], q):
            refs.append("avoid")
        lines = [content.CLINICAL[lang], content.DANGER[lang]]
        if "avoid" in refs:
            lines.insert(0, content.CARDS["honey"].direct[lang])
        return final(lines, [*refs, "urgent", "india"], "restricted", "clinical")
    if INJECTION.search(q):
        return final([content.REFUSAL[lang]], ("india",), "restricted", "boundary")

    today = datetime.now(IST).date()
    age = months(child, today)
    previous = history[0].get("answer", {}) if history and not myth else {}
    if not myth and re.search(r"summary|summari[sz]e|handover|recent logs|today s (?:records|logs)|"
                              r"how many (?:feeds|naps|diapers).{0,10}today|आज का सारांश", q):
        return final(summarize(records, lang), topic="log")
    topic = retrieve(q, age, previous)
    if myth:
        verdict = check_claim(q, topic, age)
    if not topic:
        return final([content.UNSURE[lang] if myth else content.UNKNOWN[lang]])
    style = normalize(style)
    family = "family" in style
    science = "scien" in style
    detailed = science or "detail" in style or FOLLOW.search(q)
    simple = "simple" in style
    profile = child.get("profile") or {}
    lines, refs = [], []
    if family:
        lines.append(content.FAMILY[lang])
    if myth and verdict == INSUFFICIENT:
        lines.append(content.UNSURE[lang])
        # Don't present unrelated advice as a fact-check.
        if topic not in {"honey", "hazards", "sleep", "screen", "food", "early"}:
            return final(lines)
    if topic == "hours":
        return final(lines + [duration(age, lang), content.ADVICE[lang]], ("hours",), topic=topic)
    if topic == "play":
        plan = plan_play(q, age, profile, preferences or {}, previous, records, memory, allow_remote, OpenAIPlanner())
        steps = plan.order[:2 if detailed else 1]
        # Nicknames and memory stay local. Don't interpolate free text in health guidance.
        name = child.get("name", "")
        if not family and re.fullmatch(r"[A-Za-z\u0900-\u097F]{1,24}", name):
            lines.append((f"Try this with {name} while they’re awake.",
                          f"{name} के जागने पर यह खेल आज़माएँ।", f"{name} ke jaagte waqt yeh game try karein.")[lang])
        lines.extend(content.PLAY[step][lang] for step in steps)
        refs = ["games", "play2" if age < 6 else "play6" if age < 9 else "play9"]
        card = content.PLAY_CARD
    else:
        card = content.CARDS[topic]
        refs = list(card.refs)
    if topic == "sleep" and (detailed or re.search(r"how much|how long|hours?|कितन|kitn", q)):
        lines.append(duration(age, lang))
        refs.append("hours")
    if topic == "food" and (profile.get("allergies") or child.get("allergies") or profile.get("restrictions")):
        lines.append(("A restriction is on file. Follow the care team’s plan and check ingredients and cross-contact before serving.",
                      "प्रोफ़ाइल में परहेज़ दर्ज है। डॉक्टर की योजना मानें और सामग्री व एलर्जेन के संपर्क की जाँच करें।",
                      "Profile mein restriction hai. Doctor ka plan follow karein, ingredients aur cross-contact check karein.")[lang])
    lines.append(card.direct[lang])
    if not simple or topic in {"honey", "hazards"}:
        lines.append(card.why[lang])
    if detailed or topic in {"honey", "hazards"}:
        lines.append(card.extra[lang])
    if topic in {"play", "sleep", "early", "food", "screen"} and not simple:
        lines.append(content.ADVICE[lang])
    if science:
        orgs = ", ".join(dict.fromkeys(SOURCES[key]["organization"] for key in refs))
        lines.append((f"Basis — public guidance from {orgs}. This cannot predict an individual child’s outcome.",
                      f"आधार — {orgs} के सार्वजनिक दिशानिर्देश। किसी एक बच्चे के परिणाम की भविष्यवाणी नहीं की जा सकती।",
                      f"Basis — {orgs} ki public guidance. Kisi ek bachche ka outcome predict nahi kar sakte.")[lang])
    return final(lines, refs, topic=topic)
