어디고 v8.0 (2026-12-25) — 이 파일은 올리지 않습니다.
저장소: https://github.com/ubaldos00-ship-it/odigo

[바뀐 것]
- 날씨 창의 미세먼지·초미세먼지에 가까운 측정소의 실측값(에어코리아)을 보여 줍니다.
- 측정소 이름, 시도, 거리, 측정 시각을 함께 보여 줍니다.
- 40km 안에 3시간 안의 값이 없으면 예측 모델 값을 보여 주고 그렇게 표시합니다.
- 시간별·5일 미세먼지는 예측 모델 값 그대로입니다.
- v7.9는 원부 초안이라 올리지 않습니다. v8.0은 v7.8에서 만들었습니다.

[올릴 파일 5개]
index.html
js/odigo.js
js/weather.js
.github/workflows/odigo-air.yml   (점으로 시작해서 Finder에 안 보일 수 있음: Command+Shift+마침표)
github/scripts/odigo_air.py

[올린 뒤]
Actions 탭 → 「어디고 미세먼지 실측값」 → Run workflow 를 한 번 누릅니다. 그 뒤로는 1시간에 2번 자동으로 받습니다.
