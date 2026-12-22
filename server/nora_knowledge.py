"""In-memory public knowledge only. Never index user questions or family state."""

import hashlib
import json
import math
from dataclasses import dataclass
from datetime import date
from types import MappingProxyType
from typing import Protocol
from urllib.parse import urlsplit

from . import nora_content as content

PUBLISHERS = {
    "CDC": "www.cdc.gov",
    "NHS": "www.nhs.uk",
    "WHO": "www.who.int",
    "UNICEF": "www.unicef.org",
    "Government of India": "www.mha.gov.in",
}
# Inclusive month bounds for the existing demo cards. General warnings and
# caregiver wellbeing remain available with an unknown date of birth.
BOUNDS = {
    "honey": None,
    "hazards": None,
    "wellbeing": None,
    "early": (0, 5),
    "food": (6, 11),
    "sleep": (0, 11),
    "screen": (0, 23),
    "discipline": (24, 227),
    "play": (0, 23),
}
TOPIC_LINKS = {topic: card.refs for topic, card in content.CARDS.items()} | {
    "play": ("games",)
}
REGISTRY = MappingProxyType(
    {k: MappingProxyType(dict(v)) for k, v in content.SOURCES.items()}
)


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def citations(refs):
    rows = []
    for key in dict.fromkeys(refs):
        if key not in REGISTRY:
            raise ValueError("Unregistered source")
        row = dict(REGISTRY[key])
        url = urlsplit(row["url"])
        if (
            url.scheme != "https"
            or url.netloc != PUBLISHERS.get(row["organization"])
            or not url.path
            or not all(row[k] for k in ("title", "region", "ageGroup", "reviewStatus"))
        ):
            raise ValueError("Invalid registry entry")
        for field in (
            "publicationDate",
            "lastUpdated",
            "sourceReviewDate",
            "reviewDate",
        ):
            if row[field] is not None:
                date.fromisoformat(row[field])
        rows.append(dict(row, sourceId=key, sourceVersion=fingerprint(row)))
    return rows


@dataclass(frozen=True)
class Chunk:
    topic: str
    section: str
    text: content.Translation
    refs: tuple[str, ...]
    bounds: tuple[int, int] | None
    version: str

    def eligible(self, age):
        return self.bounds is None or (
            age is not None and self.bounds[0] <= age <= self.bounds[1]
        )

    @property
    def id(self):
        return f"{self.topic}.{self.section}@{self.version}"


def validate_text(text):
    if (
        not isinstance(text, tuple)
        or len(text) != 3
        or any(
            not isinstance(t, str) or not t.strip() or len(t) > 2000 or "://" in t
            for t in text
        )
    ):
        raise ValueError("Invalid translated passage")


def ingest(topic, card):
    """A document is one authored card. Keep translated sections intact."""
    if topic not in BOUNDS or not card.refs or card.refs != TOPIC_LINKS[topic]:
        raise ValueError("Missing age policy or citations")
    sources = citations(card.refs)
    sections = {key: getattr(card, key) for key in ("direct", "why", "extra")}
    version = fingerprint([topic, BOUNDS[topic], sources, sections])
    for key, text in sections.items():
        validate_text(text)
        yield Chunk(topic, key, tuple(text), tuple(card.refs), BOUNDS[topic], version)


def build():
    for topic, card in content.CARDS.items():
        yield from ingest(topic, card)
    # The general play card applies across infancy, not just at six months.
    card = content.PLAY_CARD
    yield from ingest(
        "play", content.Card(("games",), card.direct, card.why, card.extra)
    )
    for key, text in content.PLAY.items():
        validate_text(text)
        bounds = (6 if key in {"peek", "floor"} else 0, 23)
        yield Chunk(
            "play",
            key,
            text,
            ("games",),
            bounds,
            fingerprint([key, text, bounds, citations(("games",))]),
        )


INDEX = tuple(build())


def retrieve(topic, age):
    return {c.section: c for c in INDEX if c.topic == topic and c.eligible(age)}


class Embedder(Protocol):
    def embed(self, texts: list[str]) -> list[list[float]]: ...


def unit(values):
    if (
        not values
        or len(values) > 4096
        or any(type(x) not in (int, float) or not math.isfinite(x) for x in values)
    ):
        raise ValueError("Invalid embedding")
    length = math.hypot(*values)
    if not length or not math.isfinite(length):
        raise ValueError("Invalid embedding norm")
    return [x / length for x in values]


def rank(query, passages, encoder: Embedder):
    """Cosine ranking, confined to the caller's already eligible public set."""
    vectors = encoder.embed([query, *[chunk.text[0] for chunk in passages]])
    if len(vectors) != len(passages) + 1:
        raise ValueError("Incomplete embedding batch")
    target, *docs = map(unit, vectors)
    scores = [sum(a * b for a, b in zip(target, doc, strict=True)) for doc in docs]
    return [
        chunk.section
        for _, chunk in sorted(
            zip(scores, passages), key=lambda pair: pair[0], reverse=True
        )
    ]
