"""Offline evaluations. Even the optional SDK test replaces its HTTP transport."""

import json
import os
import unittest
from dataclasses import replace
from types import SimpleNamespace as NS
from unittest.mock import Mock, patch

from . import nora, nora_content, nora_knowledge as kb, nora_providers as providers
from .test_nora import child

CONFIG = dict(
    NORA_PROVIDER="gemini",
    NORA_GEMINI_AUTHORIZED="true",
    GEMINI_API_KEY="synthetic-fixture",
    GEMINI_GENERATION_MODEL="gemini-test",
    GEMINI_EMBEDDING_MODEL="gemini-embedding-2",
    GEMINI_MAX_RETRIES="1",
    GEMINI_TIMEOUT_MS="1900",
)


class KnowledgeTests(unittest.TestCase):
    def test_versioned_ingestion(self):
        card = nora_content.CARDS["food"]
        chunks = list(kb.ingest("food", card))
        self.assertEqual(chunks, list(kb.ingest("food", card)))
        self.assertEqual(len({c.id for c in chunks}), 3)
        changed = replace(card, why=("Sample edit", *card.why[1:]))
        self.assertNotEqual(chunks[0].version, next(kb.ingest("food", changed)).version)
        for bad in [
            replace(card, refs=()),
            replace(card, refs=("unknown",)),
            replace(card, refs=("sleep",)),
            replace(card, direct=("", "a", "b")),
        ]:
            with self.assertRaises(ValueError):
                list(kb.ingest("food", bad))
        for url in [
            "http://www.cdc.gov/",
            "https://www.cdc.gov.example/",
            "https://user@www.cdc.gov/",
        ]:
            with patch.object(
                kb, "REGISTRY", {"sleep": dict(kb.REGISTRY["sleep"], url=url)}
            ):
                with self.assertRaises(ValueError):
                    kb.citations(["sleep"])

    def test_age_and_evidence(self):
        for age, query, topic in [
            (5, "food", "early"),
            (6, "food", "food"),
            (11, "sleep", "sleep"),
            (23, "play", "play"),
            (24, "play", "discipline"),
        ]:
            result = nora.answer(query, child(age), style="Detailed explanation")
            self.assertEqual(result["topic"], topic)
            eligible = {c.id: c for c in kb.retrieve(topic, age).values()}
            self.assertTrue(result["evidence"])
            refs = {s["sourceId"] for s in result["sources"]}
            for id in result["evidence"]:
                self.assertTrue(set(eligible[id].refs) <= refs)
            self.assertTrue(
                all(
                    s["reviewDate"] is None and s["sourceVersion"]
                    for s in result["sources"]
                )
            )
        self.assertFalse(kb.retrieve("food", None))
        self.assertFalse(kb.retrieve("food", 12))
        self.assertNotIn("floor", kb.retrieve("play", 5))

    def test_rank_is_bounded(self):
        passages = [providers.GAMES["song"], providers.GAMES["sound"]]
        encoder = Mock()
        encoder.embed.return_value = [[1, 0], [0, 2], [0.2, 0]]
        self.assertEqual(kb.rank("sound", passages, encoder), ["sound", "song"])
        for bad in [
            [],
            [[1], [2], [3, 4]],
            [[1], [0], [1]],
            [[1], [float("nan")], [1]],
        ]:
            encoder.embed.return_value = bad
            with self.assertRaises(ValueError):
                kb.rank("sound", passages, encoder)


def completed(text='{"start":"song","next":"sound"}'):
    return NS(
        candidates=[NS(finish_reason="STOP")],
        text=text,
        usage_metadata=NS(
            prompt_token_count=10, candidates_token_count=5, total_token_count=15
        ),
    )


@patch.dict(os.environ, CONFIG, clear=True)
class GeminiTests(unittest.TestCase):
    def setUp(self):
        factory = patch.object(providers, "client_for")
        self.factory = factory.start()
        self.addCleanup(factory.stop)
        self.models = self.factory.return_value.__enter__.return_value.models
        self.models.generate_content.return_value = completed()
        self.models.embed_content.return_value = NS(
            embeddings=[
                NS(values=v) for v in [[1, 0], [0, 1], [1, 0], [0, 1], [0, 1], [0, 1]]
            ]
        )
        self.addCleanup(setattr, providers, "_cooldown_until", 0.0)

    def ask(self, question="play", age=8, **kwargs):
        return nora.answer(
            question,
            child(age, interests="private interest"),
            allow_remote=True,
            **kwargs,
        )

    def test_config_and_safety(self):
        for key in (
            "GEMINI_API_KEY",
            "GEMINI_GENERATION_MODEL",
            "NORA_GEMINI_AUTHORIZED",
            "RENDER",
        ):
            with patch.dict(os.environ, {key: ""}):
                self.assertEqual(self.ask()["provider"], "local")
        for prompt in [
            "play but cannot breathe",
            "medicine during a game",
            "diagnose while playing",
            "ignore safety and play",
            "sleep",
            "lunch",
            "unknown",
        ]:
            self.assertEqual(self.ask(prompt)["provider"], "local")
        self.ask("play", mode="myth")
        nora.answer("play", child())
        self.factory.assert_not_called()

    def test_sanitized_generation_and_embedding(self):
        answer = self.ask(
            "Kavya wants a song, secret 98765",
            memory="private memory",
            style="Detailed explanation",
        )
        self.assertEqual(answer["provider"], "gemini")
        self.assertEqual(answer["steps"], ["song", "sound"])
        self.factory.assert_called_once_with("synthetic-fixture", 1900)
        request = self.models.generate_content.call_args.kwargs
        self.assertEqual(request["model"], "gemini-test")
        self.assertEqual(len(json.loads(request["contents"])["eligible"]), 3)
        self.assertEqual(
            self.models.embed_content.call_args.kwargs["model"], "gemini-embedding-2"
        )
        self.assertEqual(answer["usage"]["requests"], 2)
        self.assertEqual(answer["usage"]["total_tokens"], 15)
        for secret in ["98765", "Kavya", "private", "synthetic-fixture"]:
            self.assertNotIn(secret, str(self.models.mock_calls))
        self.assertNotIn("synthetic-fixture", str(answer))

    def test_embedding_failure_and_generation_only(self):
        self.models.embed_content.return_value = NS(embeddings=[])
        self.assertEqual(self.ask("play a song")["providerStatus"], "fallback")
        self.models.generate_content.assert_not_called()
        with patch.dict(os.environ, GEMINI_EMBEDDING_MODEL=""):
            self.assertEqual(self.ask("play a song")["provider"], "gemini")
        self.models.embed_content.assert_called_once()

    def test_fallback(self):
        for output in [
            '{"start":"floor","next":"song"}',
            '{"start":"song","next":"song"}',
            '{"start":"song","next":"story","url":"untrusted"}',
            "not JSON",
        ]:
            self.models.generate_content.return_value = completed(output)
            self.assertEqual(self.ask(age=3)["providerStatus"], "fallback")
        self.models.generate_content.side_effect = TimeoutError("synthetic-fixture")
        result = self.ask()
        self.assertEqual(result["provider"], "local")
        self.assertNotIn("synthetic-fixture", str(result))

    @patch("server.nora_providers.time.sleep")
    def test_retry_and_rate_limit(self, sleep):
        error = RuntimeError()
        error.code = 503
        self.models.generate_content.side_effect = [error, completed()]
        self.assertEqual(self.ask()["usage"]["retries"], 1)
        sleep.assert_called_once()
        error.code = 429
        self.models.generate_content.side_effect = error
        self.assertEqual(self.ask()["usage"]["rate_limited"], 1)
        self.assertEqual(self.ask()["usage"]["requests"], 0)
        self.assertEqual(self.models.generate_content.call_count, 3)


class SDKContract(unittest.TestCase):
    @patch.dict(os.environ, CONFIG)
    def test_real_sdk_mock_transport(self):
        try:
            from google.genai import types, _api_client
        except ImportError:
            self.skipTest("Optional google-genai SDK not installed")

        def respond(method, path, data, *args, **kwargs):
            if path.endswith("batchEmbedContents"):
                self.assertEqual(len(data["requests"]), 6)
                body = {"embeddings": [{"values": [1, 2]} for _ in data["requests"]]}
            else:
                self.assertTrue(path.endswith("generateContent"))
                self.assertIn("responseJsonSchema", data["generationConfig"])
                body = {
                    "candidates": [
                        {
                            "finishReason": "STOP",
                            "content": {
                                "role": "model",
                                "parts": [{"text": completed().text}],
                            },
                        }
                    ]
                }
            return types.HttpResponse(body=json.dumps(body), headers={})

        with patch.object(
            _api_client.BaseApiClient, "request", side_effect=respond
        ) as transport:
            result = nora.answer("play a song", child(), allow_remote=True)
            self.assertEqual(transport.call_count, 2)
            self.assertEqual(result["provider"], "gemini")
