"""Bounded play providers. No general-purpose chat or family-data interface."""

from dataclasses import dataclass, field
import json
import os
import re
import time
from typing import Protocol

from .nora_knowledge import INDEX, rank


@dataclass
class Composition:
    order: list[str]
    provider: str = "local"
    status: str = "local"
    usage: dict = field(default_factory=dict)


class Planner(Protocol):
    def compose(self, choices: list[str], cues: list[str]) -> Composition: ...


def provider_name():
    return os.getenv("NORA_PROVIDER", "local").strip().lower()


def schema(choices):
    return {
        "type": "object",
        "additionalProperties": False,
        "required": ["start", "next"],
        "properties": {
            k: {"type": "string", "enum": choices} for k in ("start", "next")
        },
    }


def parse_steps(text, choices):
    plan = json.loads(text)
    if not isinstance(plan, dict) or set(plan) != {"start", "next"}:
        raise ValueError("Unexpected plan fields")
    steps = [plan["start"], plan["next"]]
    if steps[0] == steps[1] or any(s not in choices for s in steps):
        raise ValueError("Invalid step")
    return steps


# Only public phrases derived from fixed intent IDs may be embedded.
INTENTS = {
    "song": "singing and music",
    "peek": "peekaboo and hiding",
    "sound": "talking and sounds",
    "story": "stories and books",
    "floor": "floor play and reaching",
}
GAMES = {c.section: c for c in INDEX if c.topic == "play" and c.section in INTENTS}
_cooldown_until = 0.0


def option(name, default, low, high):
    return min(high, max(low, int(os.getenv(name) or default)))


def client_for(key, timeout):
    from google import genai

    return genai.Client(
        api_key=key,
        vertexai=False,
        http_options={
            "base_url": "https://generativelanguage.googleapis.com",
            "timeout": timeout,
            "retry_options": {"attempts": 1},
        },
    )


class GeminiEmbeddings:
    def __init__(self, model, request):
        self.model = model
        self.request = request

    def embed(self, texts):
        # Explicit content boundaries prevent Embedding 2 aggregating the batch.
        contents = [{"parts": [{"text": t}]} for t in texts]
        response = self.request("embed_content", model=self.model, contents=contents)
        return [item.values for item in response.embeddings]


class GeminiPlanner:
    def compose(self, choices, cues):
        key = os.getenv("GEMINI_API_KEY", "").strip()
        model = os.getenv("GEMINI_GENERATION_MODEL", "").strip()
        embedding = os.getenv("GEMINI_EMBEDDING_MODEL", "").strip()
        if (
            os.getenv("NORA_GEMINI_AUTHORIZED") != "true"
            or not key
            or not model
            or provider_name() != "gemini"
            or any(
                k in os.environ
                for k in (
                    "RENDER",
                    "RENDER_EXTERNAL_HOSTNAME",
                    "NURTORA_HOSTED_DEMO",
                    "NURTORA_DEMO_CODE",
                )
            )
        ):
            return Composition(choices, status="unconfigured")
        usage = {"requests": 0, "retries": 0}
        if time.monotonic() < _cooldown_until:
            return Composition(
                choices, status="fallback", usage={**usage, "rate_limited": 1}
            )
        try:
            if any(
                not re.fullmatch(r"gemini-[a-zA-Z0-9._-]+", s)
                for s in (model, embedding)
                if s
            ):
                raise ValueError("Invalid model name")
            allowed = {"low energy", "followup"} | {
                f"{tag}:{k}"
                for k in choices
                for tag in ("preferred", "recent", "requested")
            }
            if not set(choices) <= GAMES.keys() or not set(cues) <= allowed:
                raise ValueError("Invalid play input")
            retries = option("GEMINI_MAX_RETRIES", 0, 0, 2)
            with client_for(
                key, option("GEMINI_TIMEOUT_MS", 5000, 500, 10000)
            ) as client:

                def request(operation, **kwargs):
                    global _cooldown_until
                    for attempt in range(retries + 1):
                        usage["requests"] += 1
                        try:
                            response = getattr(client.models, operation)(**kwargs)
                        except Exception as error:
                            code = getattr(error, "code", None)
                            if code == 429:
                                _cooldown_until = time.monotonic() + 60
                                usage["rate_limited"] = 1
                            if attempt >= retries or code not in (500, 502, 503, 504):
                                raise
                            usage["retries"] += 1
                            time.sleep(0.25 * 2**attempt)
                            continue
                        meta = getattr(response, "usage_metadata", None)
                        for field, name in (
                            ("prompt_token_count", "input_tokens"),
                            ("candidates_token_count", "output_tokens"),
                            ("total_token_count", "total_tokens"),
                        ):
                            value = getattr(meta, field, None)
                            if type(value) is int and value >= 0:
                                usage[name] = usage.get(name, 0) + value
                        return response

                ranked = choices
                intent = next(
                    (cue.split(":")[1] for cue in cues if cue.startswith("requested:")),
                    None,
                )
                if embedding and intent:
                    ranked = rank(
                        INTENTS[intent],
                        [GAMES[k] for k in choices],
                        GeminiEmbeddings(embedding, request),
                    )[:3]
                    usage["embedded_items"] = len(choices) + 1
                result = request(
                    "generate_content",
                    model=model,
                    contents=json.dumps(
                        {
                            "task": "Choose two distinct eligible play IDs. Prefer requested themes, then preferred themes. Avoid recent games. Respect low energy.",
                            "cues": cues,
                            "eligible": [
                                {"id": k, "text": GAMES[k].text[0]} for k in ranked
                            ],
                        }
                    ),
                    config={
                        "response_mime_type": "application/json",
                        "response_json_schema": schema(ranked),
                        "max_output_tokens": 512,
                        "automatic_continuation": False,
                    },
                )
                if (
                    len(result.candidates) != 1
                    or result.candidates[0].finish_reason != "STOP"
                ):
                    raise ValueError("Incomplete generation")
                return Composition(
                    parse_steps(result.text, ranked), "gemini", "completed", usage
                )
        except Exception:
            # Optional SDK failures can contain request details. Never log or return them.
            return Composition(choices, status="fallback", usage=usage)
