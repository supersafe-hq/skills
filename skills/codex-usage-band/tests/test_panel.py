import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import UUID

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import panel


class OpenUsageBandTest(unittest.TestCase):
    def test_native_entrypoint_uses_the_host_thread_id(self):
        thread_id = UUID("11111111-1111-4111-8111-111111111111")
        data = {"thread_id": str(thread_id)}

        with patch.object(panel, "snapshot", return_value=data) as snapshot:
            result = panel.call_tool({
                "name": "open_usage_band",
                "arguments": {},
                "_meta": {"threadId": str(thread_id)},
            })

        snapshot.assert_called_once_with(thread_id, allow_empty=True)
        self.assertEqual(result["structuredContent"], data)

    def test_explicit_chat_selection_takes_priority(self):
        thread_id = UUID("11111111-1111-4111-8111-111111111111")

        with patch.object(panel, "snapshot", return_value={}) as snapshot:
            panel.call_tool({
                "name": "open_usage_band",
                "arguments": {"thread_id": str(thread_id)},
                "_meta": {"threadId": "22222222-2222-4222-8222-222222222222"},
            })

        snapshot.assert_called_once_with(thread_id, allow_empty=False)

    def test_native_entrypoint_can_open_before_the_first_request(self):
        thread_id = "11111111-1111-4111-8111-111111111111"

        with patch.object(panel, "thread_rollout", return_value=None):
            result = panel.call_tool({
                "name": "open_usage_band",
                "arguments": {},
                "_meta": {"threadId": thread_id},
            })

        data = result["structuredContent"]
        self.assertEqual(data["thread_id"], thread_id)
        self.assertEqual(data["windows"], [])
        self.assertIsNone(data["context"])

    def test_existing_cards_can_read_the_updated_panel(self):
        legacy = panel.handle("resources/read", {"uri": "ui://usage-band/panel.html"})
        current = panel.handle("resources/read", {"uri": panel.URI})
        self.assertEqual(legacy["contents"][0]["text"], current["contents"][0]["text"])
