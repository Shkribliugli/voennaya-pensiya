import json
import os
import sys
import unittest
from unittest.mock import patch
import post


@patch.object(post.urllib.request, "urlopen")
class TelegramTests(unittest.TestCase):
    def test_preview_and_wrong_code(self, request):
        with patch.dict(os.environ, GITHUB_STEP_SUMMARY=os.devnull, APPROVAL="wrong"):
            with patch.object(sys, "argv", ["post.py", "preview"]):
                post.main()
            with patch.object(sys, "argv", ["post.py", "send"]):
                with self.assertRaises(SystemExit):
                    post.main()
        request.assert_not_called()
        self.assertNotEqual(post.prepare("Версия 4")[1], post.prepare("Версия 5")[1])

    def test_payload(self, request):
        response = request.return_value.__enter__.return_value
        response.read.return_value = b'{"ok":true,"result":{"message_id":12}}'
        self.assertEqual(post.send("Тест", "fake"), 12)
        payload = json.loads(request.call_args.args[0].data)
        self.assertEqual(payload["chat_id"], "@voennaya_pensiya")
        self.assertEqual(payload["text"], "Тест")
        request.assert_called_once()

    def test_missing_token_and_errors(self, request):
        with self.assertRaises(SystemExit):
            post.send("Тест", "")
        request.assert_not_called()
        request.side_effect = OSError("fake-token")
        with self.assertRaises(SystemExit) as exc:
            post.send("Тест", "fake-token")
        self.assertNotIn("fake-token", str(exc.exception))
        request.assert_called_once()

    def test_limits(self, request):
        for text in (" ", "🟢"*2049, "\u2014"):
            with self.assertRaises(ValueError):
                post.prepare(text)
        request.assert_not_called()


if __name__ == "__main__":
    unittest.main()
