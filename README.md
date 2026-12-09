# SLA가 무너지는 조건: 부하율 1.2를 넘는 순간

쿠팡 PBL 문제 1(FC 인력계획) 분석 과제 1 보고서를 웹사이트로 옮긴 것입니다.
물류센터 5곳, 546일 운영 기록(2,730행)에서 SLA(정시 출고율)가 떨어지는 조건을 찾고 인력계획 기준으로 정리했습니다.

- 작성: 한림대학교 경영학과 20212954 (AI 스마트워크)
- 분석: Python(pandas, matplotlib, scikit-learn), Antigravity / 보고서: Claude, Gemini / 표지·분석결과 모션(HTML, MP4): 생성형 AI(Claude) 제작 / 물류센터 이미지: Gemini / 모션 목소리 해설: Supertonic 음성 합성
- 데이터: PBL 문제집이 제공한 가상 데이터이며 실제 쿠팡 실적이 아닙니다.

구성: `index.html`, `css/style.css`, `js/main.js`, `assets/`(그림 12장, 보고서 28쪽 이미지, PDF)

첫 화면 3D 장면은 Three.js(MIT, `js/vendor/`)로 그렸습니다. 상자 수와 구간별 SLA 미달 비율은 보고서 표 7 값이며, 구간 안의 배치는 고르게 나눈 것입니다.
