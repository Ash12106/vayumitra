from unittest.mock import patch

from app import ChatQuestion, chat
from omni_chat import answer_chat


def test_chat_context_types():
    with patch("omni_chat.answer_chat", return_value={"answer": "ok"}) as provider:
        for context in ("live reading", {"city": "Mysuru", "aqi": 149}, None):
            assert chat(ChatQuestion(question="What is the AQI?", live_context=context))["answer"] == "ok"
            provider.assert_called_with("What is the AQI?", context)
        chat(ChatQuestion(question="What is the AQI?"))
        provider.assert_called_with("What is the AQI?", None)


def test_omniroute_response_and_settings():
    def settings(name, default=""):
        return {"OMNIROUTE_API_KEY": "test-placeholder", "OMNIROUTE_CHAT_URL": "http://localhost/chat"}.get(name, default)

    with patch("omni_chat._setting", side_effect=settings), patch("omni_chat._post", return_value={
        "choices": [{"message": {"content": "Reading received."}}]
    }) as post:
        result = answer_chat("What is the AQI?", {"city": "Mysuru", "aqi": 149})
    assert result == {"answer": "Reading received.", "source": "omniroute/ultron-free"}
    _, payload, _, timeout = post.call_args.args
    assert (payload["model"], payload["max_tokens"], payload["reasoning_effort"], timeout) == ("ultron-free", 2000, "low", 90)


def test_null_content_and_offline_fallback():
    with patch("omni_chat._setting", side_effect=lambda name, default="": "test-placeholder" if name == "OMNIROUTE_API_KEY" else default), \
         patch("omni_chat._post", return_value={"choices": [{"message": {"content": None}}]}):
        result = answer_chat("What is the AQI?", {"city": "Mysuru", "aqi": 149, "category": "Moderate"})
    assert result["source"] == "offline-fallback"
    assert "149" in result["answer"]
    assert "air quality" in answer_chat("Who won the football match?", None)["answer"]
