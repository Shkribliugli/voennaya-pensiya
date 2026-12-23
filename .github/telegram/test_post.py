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

    def test_agency_not_named_in_announcements(self, request):
        for name in ("ФСБ", "фсб", "Ф. С. Б.", "FSB", "Федеральной службы безопасности"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                post.prepare("Оклады для " + name)
        request.assert_not_called()

    def test_payload(self, request):
        response = request.return_value.__enter__.return_value
        response.read.side_effect = [b'{"ok":true,"result":{"username":"voen_pensioner_Bot"}}',
                                     b'{"ok":true,"result":{"message_id":12}}']
        self.assertEqual(post.send("Тест", "123:fake"), 12)
        payload = json.loads(request.call_args.args[0].data)
        self.assertEqual(payload["chat_id"], "@voennaya_pensiya")
        self.assertEqual(payload["text"], "Тест")
        self.assertEqual(request.call_count, 2)

    def test_missing_token_and_errors(self, request):
        with self.assertRaises(SystemExit):
            post.send("Тест", "")
        request.assert_not_called()
        request.side_effect = OSError("123:fake-token")
        with self.assertRaises(SystemExit) as exc:
            post.send("Тест", "123:fake-token")
        self.assertNotIn("123:fake-token", str(exc.exception))
        request.assert_called_once()

    def test_wrong_bot_and_auth_error(self, request):
        response = request.return_value.__enter__.return_value
        response.read.return_value = b'{"ok":true,"result":{"username":"other"}}'
        with self.assertRaisesRegex(SystemExit, "не соответствует"):
            post.send("Тест", "123:fake")
        request.assert_called_once()
        request.side_effect = post.urllib.error.HTTPError("secret", 401, "secret", {}, None)
        with self.assertRaisesRegex(SystemExit, "getMe HTTP 401") as exc:
            post.send("Тест", "123:fake")
        self.assertNotIn("secret", str(exc.exception))

    def test_limits(self, request):
        for text in (" ", "🟢"*2049, "\u2014"):
            with self.assertRaises(ValueError):
                post.prepare(text)
        request.assert_not_called()


if __name__ == "__main__":
    unittest.main()
