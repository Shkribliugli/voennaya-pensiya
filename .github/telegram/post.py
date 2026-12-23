import hashlib
import json
import os
from pathlib import Path
import sys
import re
import urllib.error
import urllib.request

CHANNEL = "@voennaya_pensiya"


def prepare(raw):
    text = raw.strip()
    if not text or len(text.encode("utf-16-le")) > 8192:
        raise ValueError("Проверьте длину поста (1-4096 символов).")
    if "\u2014" in text:
        raise ValueError("Замените длинное тире на дефис.")
    if re.search(r"ф[.\s-]*с[.\s-]*б|\bfsb\b|федеральн\w*\s+служб\w*\s+безопасности", text, re.I):
        raise ValueError("Опишите изменения без упоминания ведомства.")
    code = hashlib.sha256((CHANNEL + "\n" + text).encode()).hexdigest()[:12]
    return text, code


def api(token, method, payload):
    if not token:
        raise SystemExit("Добавьте TELEGRAM_BOT_TOKEN в секреты GitHub Actions.")
    try:
        req = urllib.request.Request(
            f"https://api.telegram.org/bot{token}/{method}",
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=20) as response:
            result = json.load(response)
        if result.get("ok") is not True:
            raise ValueError()
        return result["result"]
    except urllib.error.HTTPError as error:
        hint = {
            401: "Проверьте токен в GitHub Actions.",
            404: "Проверьте токен в GitHub Actions.",
            403: "Проверьте доступ бота к каналу.",
            400: "Проверьте адрес канала и параметры запроса.",
            429: "Превышен лимит запросов.",
        }.get(error.code, "Запрос отклонён.")
        raise SystemExit(f"Telegram {method} HTTP {error.code}. {hint}") from None
    except Exception:
        # Исключения HTTP могут содержать адрес с токеном.
        raise SystemExit("Отправка не подтверждена. Проверьте канал и права бота перед повтором.") from None


def send(text, token):
    token = (token or "").strip()
    if not token:
        raise SystemExit("Добавьте TELEGRAM_BOT_TOKEN в секреты GitHub Actions.")
    if not re.fullmatch(r"[0-9]+:[A-Za-z0-9_-]+", token):
        raise SystemExit("Неверный формат TELEGRAM_BOT_TOKEN. Сохраните только токен BotFather.")
    bot = api(token, "getMe", {})
    if not isinstance(bot, dict) or str(bot.get("username")).lower() != "voen_pensioner_bot":
        raise SystemExit("Токен не соответствует @voen_pensioner_Bot.")
    payload = {"chat_id": CHANNEL, "text": text, "link_preview_options": {"is_disabled": True}}
    result = api(token, "sendMessage", payload)
    if not isinstance(result, dict) or type(result.get("message_id")) is not int:
        raise SystemExit("Отправка не подтверждена. Проверьте канал.")
    return result["message_id"]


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
