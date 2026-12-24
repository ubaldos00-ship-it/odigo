#!/usr/bin/env python3
"""어디고 날씨 자료 — 에어코리아 실측값 · 기상청 특보·단기예보·중기예보 (2026-12-25)

GitHub Actions(.github/workflows/odigo-weather.yml, 1시간에 2번)와 PC에서 똑같이 쓴다.
  키: 환경변수 DATAGOKR_KEY (GitHub Secrets) → 없으면 KEY_FILE 환경변수가 가리키는 파일. 키 값은 출력하지 않는다.
실행: python3 odigo_weather.py 결과폴더      (지난 결과가 있는 폴더를 주면 바뀐 것만 다시 받는다)

결과 (한 가지를 못 받아도 나머지는 계속하고, 못 받은 것은 지난 파일을 그대로 둔다)
  air.json   {"at", "s": [[측정소, 시도, 위도, 경도, PM10, PM2.5, "YYYY-MM-DD HH", 측정망]]}  측정망 0 도시 1 교외 2 국가배경 3 도로변 4 항만
  warn.json  {"at", "fc": 발표, "ef": 발효, "t6": 발효 중 특보, "t7": 예비특보}
  mid.json   {"at", "fc": 발표, "land": {구역: {날짜: [날씨, 비 올 확률]}}, "txt": {시도: 전망 글}}
  idx.json   {"at", "p": [[nx, ny, 위도, 경도, "시도 시군구", 중기 구역]]}  에어코리아 측정소가 있는 기상청 5km 칸(약 530곳)
  f/nx_ny.json {"b": 발표, "h": [["YYYYMMDDHH", 기온, 날씨코드, 확률, 비mm, 눈cm, 풍속, 풍향, 습도]], "d": {날짜: [최저, 최고]}}
호출: 하루 에어코리아 약 96번, 특보 약 48번, 단기예보 약 4,300번(칸 약 530 × 발표 8번), 중기예보 약 40번
      개발계정 한도: 에어코리아 API마다 500번, 기상청 API마다 10,000번
날씨코드: WMO 번호. 다만 21 = 구름많음, 68 = 비/눈 (앱 js/weather.js 의 wx() 와 같음)
"""
import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

BASE = 'https://apis.data.go.kr/'
NET = {'도시대기': 0, '교외대기': 1, '도로변대기': 3, '항만': 4}
KST = timezone(timedelta(hours=9))
LAND = {'서울': '11B00000', '인천': '11B00000', '경기': '11B00000', '충북': '11C10000', '충남': '11C20000', '대전': '11C20000', '세종': '11C20000',
        '전북': '11F10000', '전남광주': '11F20000', '경북': '11H10000', '대구': '11H10000', '경남': '11H20000', '부산': '11H20000', '울산': '11H20000', '제주': '11G00000'}
EAST = {'강릉시', '동해시', '태백시', '삼척시', '속초시', '고성군', '양양군'}   # 강원영동
STN = {'서울': 109, '인천': 109, '경기': 109, '강원': 105, '충북': 131, '충남': 133, '대전': 133, '세종': 133, '전북': 146, '전남광주': 156,
       '경북': 143, '대구': 143, '경남': 159, '부산': 159, '울산': 159, '제주': 184}


def now():
    return datetime.now(KST)


def stamp():
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def load_key():
    key = os.environ.get('DATAGOKR_KEY', '').strip()
    path = os.environ.get('KEY_FILE', '')
    if not key and path:
        key = open(path, encoding='utf-8').read().strip()
    if not key:
        sys.exit('인증키가 없습니다 (환경변수 DATAGOKR_KEY).')
    return key if '%' in key else urllib.parse.quote(key, safe='')


KEY = ''


def call(path, waits=(0, 8, 20), kma=True):
    """목록(items)을 돌려준다. 자료 없음은 []. 끝내 못 받으면 예외(주소에 키가 있으므로 오류 종류만)."""
    err = ''
    for w in waits:
        time.sleep(w)
        try:
            url = BASE + path + ('&dataType=JSON' if kma else '&returnType=json') + '&numOfRows=2000&pageNo=1&serviceKey=' + KEY
            with urllib.request.urlopen(url, timeout=40) as r:
                d = json.loads(r.read().decode('utf-8'))['response']
            code = str(d['header']['resultCode'])
            if code == '03':
                return []
            if code != '00':
                raise ValueError('code' + code)
            it = d['body']['items']
            return it['item'] if isinstance(it, dict) else it
        except Exception as e:
            err = type(e).__name__ + ' ' + str(getattr(e, 'code', '') or (e if isinstance(e, ValueError) and str(e).startswith('code') else ''))
    raise RuntimeError(path.split('?')[0].split('/')[-1] + ' ' + err)


def save(out, name, d):
    p = os.path.join(out, name)
    with open(p + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(p + '.tmp', p)


def read(out, name):
    try:
        with open(os.path.join(out, name), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def sido(s):
    return '전남광주' if s[:2] in ('전남', '광주') else s[:2]


# ───────── 에어코리아 ─────────
def val(x, k):
    if x.get(k + 'Flag'):
        return None
    try:
        v = int(x.get(k + 'Value'))
    except (TypeError, ValueError):
        return None
    return v if v >= 0 else None


def stations():
    pos = {}
    for x in call('B552584/MsrstnInfoInqireSvc/getMsrstnList?x=1', kma=False):
        try:
            la, ln = round(float(x['dmX']), 4), round(float(x['dmY']), 4)
        except (TypeError, ValueError):
            continue
        if 32 < la < 39 and 124 < ln < 132:
            pos[x['stationName']] = (la, ln, x.get('addr') or '', NET.get(x.get('mangName'), 2))
    if len(pos) < 300:
        raise RuntimeError('측정소 목록이 너무 적음 %d' % len(pos))
    return pos


def air(out, pos):
    rows = []
    for x in call('B552584/ArpltnInforInqireSvc/getCtprvnRltmMesureDnsty?ver=1.3&sidoName=' + urllib.parse.quote('전국'), kma=False):
        p, a, b = pos.get(x['stationName']), val(x, 'pm10'), val(x, 'pm25')
        if p and x.get('dataTime') and (a is not None or b is not None):
            rows.append([x['stationName'], x['sidoName'], p[0], p[1], a, b, x['dataTime'][:13], p[3]])   # 24시 = 다음 날 0시
    if len(rows) < 300:
        raise RuntimeError('측정값이 너무 적음 %d' % len(rows))
    save(out, 'air.json', {'src': '한국환경공단 에어코리아 (실시간 측정값, 확정 전 자료)', 'at': stamp(), 's': rows})
    return '%d곳, 최근 %s시' % (len(rows), max(r[6] for r in rows))


# ───────── 기상청 특보 ─────────
def warn(out):
    x = call('1360000/WthrWrnInfoService/getPwnStatus?x=1')
    if not x:
        raise RuntimeError('특보 현황 없음')
    x = x[0]
    save(out, 'warn.json', {'src': '기상청 기상특보', 'at': stamp(), 'fc': str(x.get('tmFc') or ''), 'ef': str(x.get('tmEf') or ''),
                            't6': (x.get('t6') or '').strip(), 't7': (x.get('t7') or '').strip()})
    return '발표 ' + str(x.get('tmFc'))


# ───────── 기상청 중기예보 (06시·18시 발표) ─────────
def mid(out):
    n = now() - timedelta(minutes=20)
    base = n.replace(hour=18 if n.hour >= 18 else 6, minute=0) if n.hour >= 6 else (n - timedelta(days=1)).replace(hour=18, minute=0)
    fc = base.strftime('%Y%m%d%H%M')
    if (read(out, 'mid.json') or {}).get('fc') == fc:
        return '그대로 ' + fc
    land, txt = {}, {}
    for reg in sorted(set(LAND.values()) | {'11D10000', '11D20000'}):
        r = call('1360000/MidFcstInfoService/getMidLandFcst?regId=%s&tmFc=%s' % (reg, fc))
        if not r:
            return '아직 없음 ' + fc
        r, o = r[0], {}
        for k in range(3, 11):
            day = (base + timedelta(days=k)).strftime('%Y-%m-%d')
            if r.get('wf%dAm' % k):
                a, b = (r['wf%dAm' % k], r.get('rnSt%dAm' % k) or 0), (r.get('wf%dPm' % k) or '', r.get('rnSt%dPm' % k) or 0)
                wet = re.compile('비|눈|소나기')
                o[day] = list(a if (wet.search(a[0]) and not wet.search(b[0])) else b)   # 비·눈이 있는 쪽, 같으면 오후
                o[day][1] = max(int(a[1]), int(b[1]))
            elif r.get('wf%d' % k):
                o[day] = [r['wf%d' % k], int(r.get('rnSt%d' % k) or 0)]
        land[reg] = o
    got = {}
    for sd, stn in STN.items():
        if stn not in got:
            t = call('1360000/MidFcstInfoService/getMidFcst?stnId=%d&tmFc=%s' % (stn, fc))
            got[stn] = (t[0].get('wfSv') or '').strip() if t else ''
        txt[sd] = got[stn]
    save(out, 'mid.json', {'src': '기상청 중기예보', 'at': stamp(), 'fc': fc, 'land': land, 'txt': txt})
    return '발표 ' + fc


# ───────── 기상청 단기예보 (02·05·08·11·14·17·20·23시 발표) ─────────
def grid(la, ln):
    """위경도 → 기상청 5km 격자 (기상청 기술문서의 람베르트 변환)"""
    r = math.pi / 180
    s1, s2, ol, oa, R = 30 * r, 60 * r, 126 * r, 38 * r, 6371.00877 / 5
    t = lambda a: math.tan(math.pi / 4 + a / 2)
    sn = math.log(math.cos(s1) / math.cos(s2)) / math.log(t(s2) / t(s1))
    sf = t(s1) ** sn * math.cos(s1) / sn
    ro, ra, th = R * sf / t(oa) ** sn, R * sf / t(la * r) ** sn, (ln * r - ol) * sn
    return int(ra * math.sin(th) + 43 + .5), int(ro - ra * math.cos(th) + 136 + .5)


def amount(v, small, hourly):
    """'강수없음' '1mm 미만' '3.0mm' '30.0~50.0mm' '50.0mm 이상' → 숫자. 3시간 간격 구간의 강도 부호(1·2·3)는 None"""
    v = str(v or '').strip()
    if v in ('', '0', '강수없음', '적설없음'):
        return 0
    if not hourly:
        return None
    if '미만' in v:
        return small
    n = [float(x) for x in re.findall(r'\d+(?:\.\d+)?', v)]
    return round(sum(n) / len(n), 1) if n else None


def code(x, rain, snow):
    p = str(x.get('PTY', '0'))
    if p == '1':
        return 65 if (rain or 0) >= 15 else 63 if (rain or 0) >= 3 else 61
    if p == '2':
        return 68
    if p == '3':
        return 75 if (snow or 0) >= 3 else 73 if (snow or 0) >= 1 else 71
    if p == '4':
        return 81 if (rain or 0) >= 3 else 80
    return {'1': 0, '3': 21}.get(str(x.get('SKY')), 3)


def cell(items, base, old):
    T = {}
    for x in items:
        T.setdefault(x['fcstDate'] + x['fcstTime'][:2], {})[x['category']] = x['fcstValue']
    ks = sorted(T)
    tm = [datetime.strptime(k, '%Y%m%d%H') for k in ks]
    h, d = [], {}
    f = lambda v: None if v is None else float(v)
    for i, k in enumerate(ks):
        x = T[k]
        if 'TMP' not in x:
            continue
        hourly = i > 0 and tm[i] - tm[i - 1] == timedelta(hours=1) or i == 0
        a, b = amount(x.get('PCP'), 0.5, hourly), amount(x.get('SNO'), 0.3, hourly)
        h.append([k, f(x['TMP']), code(x, a, b), int(float(x.get('POP') or 0)), a, b, f(x.get('WSD')) if hourly else None, f(x.get('VEC')) if hourly else None, f(x.get('REH'))])
        day = k[:4] + '-' + k[4:6] + '-' + k[6:8]
        for j, c in enumerate(('TMN', 'TMX')):
            if c in x:
                d.setdefault(day, [None, None])[j] = f(x[c])
    # 오늘 최저·최고는 이른 발표에만 있음 → 지난 파일에서 이어받는다
    today = now().strftime('%Y-%m-%d')
    o = ((old or {}).get('d') or {}).get(today)
    if o:
        t = d.setdefault(today, [None, None])
        d[today] = [t[0] if t[0] is not None else o[0], t[1] if t[1] is not None else o[1]]
    return {'b': base, 'h': h, 'd': d}


def short(out, pos):
    P = {}
    for la, ln, addr, _ in pos.values():
        g, w = grid(la, ln), addr.split()
        if g in P or len(w) < 2:
            continue
        sd = sido(w[0])
        sg = '' if sd == '세종' else w[1]
        P[g] = [g[0], g[1], la, ln, (sd + ' ' + sg).strip(), ('11D20000' if sg in EAST else '11D10000') if sd == '강원' else LAND.get(sd, '')]
    save(out, 'idx.json', {'src': '기상청 단기예보', 'at': stamp(), 'p': list(P.values())})
    os.makedirs(os.path.join(out, 'f'), exist_ok=True)
    n = now() - timedelta(minutes=15)                      # 발표 10분 뒤부터 받을 수 있음
    hh = [x for x in (2, 5, 8, 11, 14, 17, 20, 23) if x <= n.hour]
    b = n.replace(hour=hh[-1]) if hh else (n - timedelta(days=1)).replace(hour=23)
    base = b.strftime('%Y%m%d%H')
    todo = [g for g in P if (read(out, 'f/%d_%d.json' % g) or {}).get('b') != base]
    bad, t0 = [], time.time()

    def one(g):
        if len(bad) > 40 or time.time() - t0 > 720:      # 서버가 멈췄거나 12분이 지나면 그만 → 다음 실행 때 남은 칸만 받음
            return 0
        name = 'f/%d_%d.json' % g
        try:
            it = call('1360000/VilageFcstInfoService_2.0/getVilageFcst?base_date=%s&base_time=%s00&nx=%d&ny=%d' % (base[:8], base[8:], g[0], g[1]), waits=(0, 3))
            c = cell(it, base, read(out, name))
            if len(c['h']) < 24:
                raise RuntimeError('짧음')
            save(out, name, c)
            return 1
        except Exception as e:
            bad.append(str(e))
            return 0

    with ThreadPoolExecutor(8) as ex:
        done = sum(ex.map(one, todo))
    keep = {'%d_%d.json' % g for g in P}
    for x in os.listdir(os.path.join(out, 'f')):
        if x not in keep:
            os.remove(os.path.join(out, 'f', x))
    return '발표 %s, 칸 %d 가운데 %d 새로 받음, 실패 %d %s' % (base, len(P), done, len(bad), sorted(set(bad))[:3])


def main(out):
    global KEY
    KEY = load_key()
    os.makedirs(out, exist_ok=True)
    ok = 0
    pos = None
    try:
        pos = stations()
    except Exception as e:
        print('::warning::측정소 목록 실패:', e)
    for nm, fn in (('미세먼지', pos and (lambda: air(out, pos))), ('특보', lambda: warn(out)), ('중기예보', lambda: mid(out)), ('단기예보', pos and (lambda: short(out, pos)))):
        if not fn:
            continue
        try:
            print(nm, fn(), flush=True)
            ok += 1
        except Exception as e:
            print('::warning::' + nm + ' 실패 (지난 자료 유지):', str(e).replace(KEY, '[KEY]'), flush=True)
    if not ok:
        sys.exit('모두 받지 못했습니다.')


if __name__ == '__main__':
    main(sys.argv[1])
