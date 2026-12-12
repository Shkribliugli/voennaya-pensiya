import hashlib
import json
import os
from pathlib import Path
import sys
import urllib.request

CHANNEL = "@voennaya_pensiya"


def prepare(raw):
    text = raw.strip()
    if not text or len(text.encode("utf-16-le")) > 8192:
        raise ValueError("Проверьте длину поста (1-4096 символов).")
    if "\u2014" in text:
        raise ValueError("Замените длинное тире на дефис.")
    code = hashlib.sha256((CHANNEL + "\n" + text).encode()).hexdigest()[:12]
    return text, code


def send(text, token):
    if not token:
        raise SystemExit("Добавьте TELEGRAM_BOT_TOKEN в секреты GitHub Actions.")
    payload = {"chat_id": CHANNEL, "text": text, "link_preview_options": {"is_disabled": True}}
    try:
        req = urllib.request.Request(
            f"https://api.telegram.org/bot{token}/sendMessage",
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=20) as response:
            result = json.load(response)
        if result.get("ok") is not True:
            raise ValueError()
        return int(result["result"]["message_id"])
    except Exception:
        # Исключения HTTP могут содержать адрес с токеном.
        raise SystemExit("Отправка не подтверждена. Проверьте канал и права бота перед повтором.") from None


def main():
    text, code = prepare(Path(__file__).with_name("post.txt").read_text(encoding="utf-8"))
    mode = sys.argv[1]
    if mode == "preview":
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as out:
            print(f"## Черновик для {CHANNEL}\n\nКод подтверждения `{code}`\n", file=out)
            for line in text.splitlines():
                print("    " + line, file=out)
        return
    if mode != "send" or os.environ.get("APPROVAL", "").strip() != code:
        raise SystemExit("Сверьте код с последним предпросмотром.")
    message = send(text, os.environ.get("TELEGRAM_BOT_TOKEN"))
    print(f"Опубликовано https://t.me/{CHANNEL[1:]}/{message}")


if __name__ == "__main__":
    main()
