#!/usr/bin/env python3
"""주식 담당: 종목 이름이나 6자리 종목 코드로 현재 주가를 조회한다."""

import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))
API_URL = "https://m.stock.naver.com/api/stock/{code}/basic"
TIMEOUT_SECONDS = 10

# 자주 쓰이는 종목 이름 → 종목 코드 (6자리). 목록에 없는 이름은 코드를 직접 입력한다.
STOCKS = {
    "삼성전자": "005930",
    "SK하이닉스": "000660",
    "현대차": "005380",
    "기아": "000270",
    "LG화학": "051910",
    "삼성SDI": "006400",
    "NAVER": "035420",
    "카카오": "035720",
    "셀트리온": "068270",
    "LG생활건강": "051900",
    "삼성바이오로직스": "207940",
    "POSCO홀딩스": "005490",
    "현대모비스": "012330",
    "KB금융": "105560",
    "신한지주": "055550",
    "하나금융지주": "086790",
    "SK텔레콤": "017670",
    "KT": "030200",
    "LG유플러스": "032640",
    "LG전자": "066570",
    "삼성물산": "028260",
    "삼성화재": "000810",
    "삼성생명": "032830",
    "두산에너빌리티": "034020",
    "HD현대": "267250",
    "에코프로": "086520",
    "에코프로비엠": "247540",
    "엘앤에프": "066970",
    "펄어비스": "263750",
    "리노공업": "058470",
    "휴젤": "145020",
    "알테오젠": "196170",
    "레인보우로보틱스": "277810",
    "더블유씨피": "393890",
    "클래시스": "214150",
}


# 이름 표기 차이 (입력 이름 ↔ API 표기)
ALIASES = {"네이버": "NAVER"}


class LookupError(Exception):
    """종목을 확인하지 못했을 때 발생한다."""


def _normalise(text):
    return text.replace(" ", "").lower()


def _number(text):
    return int(text.replace(",", "").replace("+", ""))


def _resolve(query):
    text = query.strip().strip("\"'")
    if text.isdigit() and len(text) == 6:
        return text, None
    code = STOCKS.get(text) or STOCKS.get(ALIASES.get(text, ""))
    if code is None:
        for name, candidate in STOCKS.items():
            if _normalise(name) == _normalise(text):
                text = name
                code = candidate
                break
    if code is None:
        raise LookupError("종목 이름과 종목 코드 목록에서 찾지 못했습니다.")
    return code, text


def _fetch(code):
    request = urllib.request.Request(
        API_URL.format(code=code), headers={"User-Agent": "Mozilla/5.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            return json.load(response)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise LookupError("시세 서버에 연결하지 못했습니다.") from exc


def quote(query):
    """조회 결과를 사람이 읽는 문장으로 돌려준다."""
    code, name = _resolve(query)
    data = _fetch(code)

    api_name = data.get("stockName", "")
    if name and _normalise(api_name) != _normalise(name):
        if _normalise(ALIASES.get(name, "")) != _normalise(api_name):
            raise LookupError("종목 코드와 이름이 서로 맞지 않습니다.")

    price = _number(data["closePrice"])
    is_open = data.get("marketStatus") == "OPEN"
    label = "현재가" if is_open else "종가"

    line = f"{api_name} ({code}) {label} {price:,}원"
    difference = data.get("compareToPreviousClosePrice")
    if difference is not None:
        change = _number(difference)
        ratio = data.get("fluctuationsRatio")
        detail = f"전일 대비 {change:+,}원"
        if ratio is not None:
            detail += f" ({float(ratio):+.2f}%)"
        line += f" ({detail})"

    checked = datetime.now(KST)
    return "\n".join(
        [
            line,
            f"확인 시각: {checked:%Y-%m-%d %H:%M} KST",
            "출처: 네이버 금융",
        ]
    )


def main(argv):
    if "-h" in argv or "--help" in argv:
        print("사용법: python3 stock_agent.py <종목 이름 또는 6자리 종목 코드>")
        return 0
    if len(argv) != 2:
        print("사용법: python3 stock_agent.py <종목 이름 또는 6자리 종목 코드>", file=sys.stderr)
        return 2

    try:
        print(quote(argv[1]))
        return 0
    except LookupError as exc:
        print("찾지 못했습니다.")
        print(f"이유: {exc}")
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))