import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode, unquote
from urllib.request import urlopen
from urllib.error import HTTPError, URLError

key = unquote(os.environ.get("WATER_QUALITY_SERVICE_KEY", "").strip())
if not key:
    raise SystemExit("Missing WATER_QUALITY_SERVICE_KEY.")
base = "https://apis.data.go.kr/B500001/waternow/twdClwr/wdr/clwrList"
page, received, total = 1, 0, None
latest = {}
seen_first = set()
while page <= 200:
    params = {"serviceKey": key, "pageNo": page, "numOfRows": 100, "_type": "json"}
    for attempt in range(3):
        try:
            with urlopen(base + "?" + urlencode(params), timeout=30) as response:
                payload = json.load(response)
            break
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise SystemExit("Water API HTTP error " + str(error.code) + " on page " + str(page)) from None
        except (URLError, OSError, TimeoutError, ValueError) as error:
            if attempt == 2:
                raise SystemExit("Water API connection or JSON error on page " + str(page) + " (" + type(error).__name__ + ").") from None
        time.sleep((2, 6)[attempt])
    root = payload.get("response", {})
    code = str(root.get("header", {}).get("resultCode", ""))
    if code not in ("0", "00"):
        raise SystemExit("Water API response code " + (code if code.isdigit() else "unknown"))
    body = root.get("body", {})
    try:
        total = int(body.get("totalCount", 0))
    except (TypeError, ValueError):
        raise SystemExit("Water API returned an invalid count.") from None
    items = body.get("items", {})
    if isinstance(items, dict):
        items = items.get("item", [])
    if isinstance(items, dict):
        items = [items]
    if not isinstance(items, list):
        raise SystemExit("Water API returned invalid records.")
    if not items:
        if received < total:
            raise SystemExit("Water API pagination stopped before all records were received.")
        break
    # Reject a service that silently ignores pageNo.
    first = json.dumps(items[0], ensure_ascii=False, sort_keys=True)
    if first in seen_first:
        raise SystemExit("Water API repeated a page; results are incomplete.")
    seen_first.add(first)
    for row in items:
        if not isinstance(row, dict):
            continue
        name = str(row.get("nm") or "").strip()
        operator = str(row.get("wtwkBsnm") or "").strip()
        date = str(row.get("collDt") or "").strip()
        month = str(row.get("inspctMonth") or "").strip()
        if not name or not operator or not (date or month):
            continue
        identity = (operator, name)
        entry = {"name": name, "operator": operator, "address": str(row.get("lc") or ""),
                 "sampleDate": date, "inspectionMonth": month,
                 "ph": row.get("ph"), "turbidity": row.get("tu"), "chlorine": row.get("rc")}
        if identity not in latest or (date or month) > (latest[identity]["sampleDate"] or latest[identity]["inspectionMonth"]):
            latest[identity] = entry
    received += len(items)
    print('Received page', page, '·', received, 'of', total, flush=True)
    if received >= total:
        break
    page += 1
if received < (total or 0) or not latest:
    raise SystemExit("No complete usable water-quality records were returned.")
out = {"source": "한국수자원공사 상수도 정수 수질검사 정보",
       "sourceUrl": "https://www.data.go.kr/data/15134145/openapi.do",
       "collectedAt": datetime.now(timezone.utc).isoformat(),
       "coverage": "해당 API에 검사자료가 있는 정수장; 전국 전체 목록 아님",
       "records": sorted(latest.values(), key=lambda r: (r["operator"], r["name"]))}
Path(os.environ["RUNNER_TEMP"], "water-quality.json").write_text(
    json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("Fetched", received, "records; selected", len(latest), "latest station records.")
print("Latest sample date:", max((r["sampleDate"] or r["inspectionMonth"] for r in latest.values()), default="unknown"))
