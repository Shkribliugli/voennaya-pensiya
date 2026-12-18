"""Private statistics delivery. No tokens, personal IDs or counts in Actions logs."""
import base64
import ctypes
import ctypes.util
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
import re
import sys
import urllib.error
import urllib.request

MSK = timezone(timedelta(hours=3))
CHANNEL = '@voennaya_pensiya'
BOT = 'voen_pensioner_bot'
PANEL = 'https://vp-counters.lightcob32.chatgpt.site/'
FIELDS = 'devices fresh opens standalone telegram pension service home timeline quick forecast settings history'.split()
# Hash only. Never publish the /start payload or any Telegram user identifier.
CHALLENGE = '4695a18c1519554e351fd17fe09a5e03e7f8d4d62bd05dc746c6ea0e741fc8ea'
SINCE = int(datetime(2026, 12, 18, 13, 3, tzinfo=timezone.utc).timestamp())
SIZE = 384


class Stop(Exception):
    pass


def require(condition, reason):
    if not condition:
        raise Stop(reason)


def api(token, method, params=None):
    raw = json.dumps(params or {}).encode()
    url = 'https://api.telegram.org/bot' + token + '/' + method
    try:
        req = urllib.request.Request(url, data=raw, headers={'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=18) as response:
            result = json.load(response)
        require(result.get('ok') is True, 'Telegram rejected ' + method)
        return result['result']
    except urllib.error.HTTPError as error:
        raise Stop('Telegram ' + method + ' HTTP ' + str(error.code)) from None
    except Exception:
        raise Stop('Telegram did not confirm ' + method) from None


def mac(token, purpose):
    return hmac.digest(token.encode(), b'vp/stats/v1/' + purpose.encode(), 'sha256')


def binding(token, user):
    return mac(token, 'recipient/' + str(user)).hex()


def administrators(token):
    records = api(token, 'getChatAdministrators', {'chat_id': CHANNEL})
    return {item['user']['id'] for item in records
            if item.get('status') in ('creator', 'administrator')
            and item.get('user', {}).get('is_bot') is False
            and type(item['user'].get('id')) is int and item['user']['id'] > 0}


def match_update(updates, digest, since):
    matches = set()
    for item in updates:
        msg = item.get('message') or {}
        chat, sender = msg.get('chat', {}), msg.get('from', {})
        if (chat.get('type') != 'private' or type(chat.get('id')) is not int or chat['id'] <= 0
                or sender.get('id') != chat['id'] or sender.get('is_bot') is not False
                or not since <= msg.get('date', 0) <= since + 86400
                or 'forward_origin' in msg or 'via_bot' in msg):
            continue
        command, _, data = msg.get('text', '').strip().partition(' ')
        if command not in ('/start', '/start@'+BOT):
            continue
        if hmac.compare_digest(hashlib.sha256(data.strip().encode()).hexdigest(), digest):
            matches.add(chat['id'])
    require(len(matches) == 1, 'No unique private /start found')
    return matches.pop()


def pair(token):
    require(not api(token, 'getWebhookInfo').get('url'), 'Bot webhook in use. No settings changed.')
    # Omitting offset neither acknowledges other updates nor changes webhook settings.
    messages = api(token, 'getUpdates', {'limit': 100, 'timeout': 0})
    uid = match_update(messages, CHALLENGE, SINCE)
    require(uid in administrators(token), 'Private chat verified but not a channel administrator')
    return binding(token, uid)


def recipient(token, tag):
    matches = [uid for uid in administrators(token) if hmac.compare_digest(binding(token, uid), tag)]
    require(len(matches) == 1, 'Bound account not found. Stopping.')
    return matches[0]


def sodium():
    lib = ctypes.CDLL(ctypes.util.find_library('sodium') or 'libsodium.so.23')
    require(lib.sodium_init() >= 0, 'libsodium unavailable')
    require(lib.crypto_box_sealbytes() == 48 and lib.crypto_box_publickeybytes() == 32
            and lib.crypto_box_secretkeybytes() == 32 and lib.crypto_box_seedbytes() == 32,
            'Unsupported sealed box format')
    return lib


def keys(token):
    # Domain-separated seed stays inside Actions. Only the public key leaves the runner.
    pub, secret = ctypes.create_string_buffer(32), ctypes.create_string_buffer(32)
    require(sodium().crypto_box_seed_keypair(pub, secret, mac(token, 'sealed-box')) == 0, 'Key unavailable')
    return pub.raw, secret.raw


def validate(record):
    require(isinstance(record, dict) and set(record) == set(FIELDS), 'Invalid summary schema')
    require(all(type(v) is int and 0 <= v < 10**10 for v in record.values()), 'Invalid counts')
    require(record['fresh'] <= record['devices'] <= record['opens']
            and record['standalone'] <= record['opens'] and record['telegram'] <= record['opens'],
            'Inconsistent counts')


def seal(pubhex, tag, day, record):
    validate(record)
    require(re.fullmatch('[a-f0-9]{64}', pubhex) and re.fullmatch('[a-f0-9]{64}', tag), 'Invalid pairing')
    raw = json.dumps([day, tag, [record[k] for k in FIELDS]], separators=(',', ':')).encode()
    require(len(raw) <= SIZE, 'Oversize')
    out = ctypes.create_string_buffer(SIZE + 48)
    require(sodium().crypto_box_seal(out, raw.ljust(SIZE), ctypes.c_ulonglong(SIZE),
                                     bytes.fromhex(pubhex)) == 0, 'Unable to encrypt')
    return base64.urlsafe_b64encode(out.raw).decode()


def unseal(token, encoded, day):
    pub, secret = keys(token)
    buf = ctypes.create_string_buffer(SIZE)
    raw = base64.b64decode(encoded, altchars=b'-_', validate=True)
    require(len(raw) == SIZE + 48 and sodium().crypto_box_seal_open(
        buf, raw, ctypes.c_ulonglong(len(raw)), pub, secret) == 0, 'Invalid envelope')
    stamp, tag, values = json.loads(buf.raw)
    require(stamp == day and re.fullmatch('[a-f0-9]{64}', tag), 'Invalid day or recipient')
    result = dict(zip(FIELDS, values, strict=True))
    validate(result)
    return tag, result


def message(day, counts, partial):
    validate(counts)
    date = datetime.strptime(day, '%Y-%m-%d').strftime('%d.%m.%Y')
    title = 'Военная пенсия · ' + date
    lines = [title, 'Промежуточная сводка за сегодня, МСК' if partial else 'Итоги дня по Москве', '']
    n, first = counts['devices'], counts['fresh']
    if not n:
        lines += ['Пока нет данных от участников за этот день.',
                  'Это не означает, что приложение никто не открывал.']
    else:
        lines += [f'Активных браузеров - {n}', f'Новых - {first} · Вернулись - {n-first}',
                  f'Запусков - {counts["opens"]}', f'С экрана «Домой» - {counts["standalone"]}',
                  f'Переходов из Telegram - {counts["telegram"]}', '',
                  f'Расчётов пенсии - {counts["pension"]}', f'Расчётов выслуги - {counts["service"]}']
        pages = ['Главная', 'Служба', 'Расчёт', 'Прогноз', 'Ещё', 'История']
        activity = [(name, counts[k]) for name, k in zip(pages, FIELDS[7:]) if counts[k]]
        if activity:
            lines += ['', 'Чаще открывали']
            lines += [f'{name} - {hits}' for name, hits in sorted(activity, key=lambda x: -x[1])[:3]]
    lines += ['', 'Только добровольные участники. Данные могут дополниться в течение двух дней.', PANEL]
    return '\n'.join(lines)


def deliver(token, day, envelope):
    today = datetime.now(MSK).date()
    require(day in (str(today), str(today - timedelta(days=1))), 'Invalid report date')
    tag, counts = unseal(token, envelope, day)
    uid = recipient(token, tag)
    chat = api(token, 'getChat', {'chat_id': uid})
    require(chat.get('id') == uid and chat.get('type') == 'private' and uid > 0, 'Not a private chat')
    text = message(day, counts, day == str(today))
    res = api(token, 'sendMessage', {'chat_id': uid, 'text': text, 'protect_content': True,
                                    'link_preview_options': {'is_disabled': True}})
    require(res.get('chat', {}).get('type') == 'private' and res['chat'].get('id') == uid
            and type(res.get('message_id')) is int, 'Delivery unconfirmed. Verify before retrying.')
    print('PRIVATE_DELIVERY_CONFIRMED')


def main():
    if len(sys.argv) > 1 and sys.argv[1] == 'seal':
        data = json.load(sys.stdin)
        print(seal(data['public'], data['tag'], data['day'], data['counts']))
        return
    token = os.environ.get('TELEGRAM_BOT_TOKEN','').strip()
    require(token and api(token, 'getMe').get('username', '').lower() == BOT, 'Unexpected bot')
    if os.environ['OPERATION'] == 'pair':
        tag = pair(token)
        print('VERIFIED_BINDING=' + tag)
        print('PUBLIC_BOX_KEY=' + keys(token)[0].hex())
    elif os.environ['OPERATION'] in ('daily','snapshot'):
        delta = int(os.environ['OPERATION'] == 'daily')
        require(os.environ['REPORT_DAY'] == str(datetime.now(MSK).date()-timedelta(days=delta)),
                'Wrong day for selected report')
        deliver(token, os.environ['REPORT_DAY'], os.environ['ENVELOPE'])
    else:
        raise Stop('Unknown operation')


if __name__ == '__main__':
    try:
        main()
    except Stop as e:
        sys.exit(str(e))
    except Exception:
        sys.exit('Could not complete private delivery. No automatic retry.')
