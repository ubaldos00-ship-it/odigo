#!/usr/bin/env python3
"""어디고 미세먼지 실측값 — 에어코리아 전국 측정소의 가장 최근 PM10·PM2.5 (2026-12-25)

GitHub Actions(.github/workflows/odigo-air.yml, 1시간에 2번)와 PC에서 똑같이 쓴다.
  키:   환경변수 DATAGOKR_KEY (GitHub Secrets) → 없으면 KEY_FILE 환경변수가 가리키는 파일
  호출: 실행할 때마다 2번 (대기오염정보 1, 측정소정보 1). 하루 약 96번, 개발계정 한도는 API마다 하루 500번
  결과: air.json = {"src", "at": 만든 시각(UTC), "s": [[이름, 시도, 위도, 경도, PM10, PM2.5, "YYYY-MM-DD HH", 측정망], …]}
        값이 없거나 점검 중이면 null. 측정망: 0 도시대기, 1 교외대기, 2 국가배경농도, 3 도로변대기, 4 항만
실행: python3 odigo_air.py 결과파일
키 값은 어떤 경우에도 출력하지 않는다.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone

BASE = 'https://apis.data.go.kr/B552584/'
AIR = 'ArpltnInforInqireSvc/getCtprvnRltmMesureDnsty?ver=1.3&sidoName=' + urllib.parse.quote('전국')
STA = 'MsrstnInfoInqireSvc/getMsrstnList?x=1'
NET = {'도시대기': 0, '교외대기': 1, '도로변대기': 3, '항만': 4}


def load_key():
    key = os.environ.get('DATAGOKR_KEY', '').strip()
    path = os.environ.get('KEY_FILE', '')
    if not key and path:
        key = open(path, encoding='utf-8').read().strip()
    if not key:
        sys.exit('인증키가 없습니다 (환경변수 DATAGOKR_KEY).')
    return key if '%' in key else urllib.parse.quote(key, safe='')


def items(key, path):
    err = ''
    for wait in (0, 10, 30):
        time.sleep(wait)
        try:
            url = BASE + path + '&returnType=json&numOfRows=2000&pageNo=1&serviceKey=' + key
            with urllib.request.urlopen(url, timeout=40) as r:
                return json.loads(r.read().decode('utf-8'))['response']['body']['items']
        except Exception as e:  # 주소에 키가 있으므로 오류 종류만 남긴다
            err = type(e).__name__ + ' ' + str(getattr(e, 'code', ''))
    sys.exit('받지 못했습니다: ' + path.split('?')[0] + ' ' + err)


def val(x, k):
    if x.get(k + 'Flag'):
        return None
    try:
        v = int(x.get(k + 'Value'))
    except (TypeError, ValueError):
        return None
    return v if v >= 0 else None


def main(out):
    key = load_key()
    pos = {x['stationName']: x for x in items(key, STA)}
    rows = []
    for x in items(key, AIR):
        p = pos.get(x['stationName'])
        a, b = val(x, 'pm10'), val(x, 'pm25')
        if not p or not x.get('dataTime') or (a is None and b is None):
            continue
        try:
            la, ln = round(float(p['dmX']), 4), round(float(p['dmY']), 4)
        except (TypeError, ValueError):
            continue
        # 24:00 은 그대로 둔다(그날의 끝) → 화면이 다음 날 0시로 읽는다
        rows.append([x['stationName'], x['sidoName'], la, ln, a, b, x['dataTime'][:13], NET.get(p.get('mangName') or x.get('mangName'), 2)])
    if len(rows) < 300:  # 자료가 크게 비면 지난 파일을 그대로 둔다
        sys.exit('측정소가 너무 적습니다: %d' % len(rows))
    d = {'src': '한국환경공단 에어코리아 (실시간 측정값, 확정 전 자료)', 'at': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 's': rows}
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    print('측정소', len(rows), '곳, 가장 최근', max(r[6] for r in rows))


if __name__ == '__main__':
    main(sys.argv[1])
