# 텍스처 출처

전부 **CC0 1.0**(퍼블릭 도메인) — 출처 표기 의무 없음. 기록은 나중에 바꿀 때를 위해 남긴다.

| 파일 | 원본 | 출처 |
|---|---|---|
| `floor.*` | Wood092 | ambientCG (https://ambientcg.com/view?id=Wood092) |
| `plank.*`, `plank2.jpg` | Wood094 | ambientCG (https://ambientcg.com/view?id=Wood094) |
| `beam.*`, `wood2.jpg`, `log.*`, `log2.jpg` | Wood095 | ambientCG (https://ambientcg.com/view?id=Wood095) |
| `plaster.*`, `cream.jpg` | Plaster002 | ambientCG (https://ambientcg.com/view?id=Plaster002) |
| `stone.*`, `stone2.jpg` | Bricks102 | ambientCG (https://ambientcg.com/view?id=Bricks102) |
| `grass.*`, `grass2.jpg` | Ground037 | ambientCG (https://ambientcg.com/view?id=Ground037) |
| `shingle.*`, `shingle2.jpg` | RoofingTiles002 (어두운 비늘 슬레이트) | ambientCG (https://ambientcg.com/view?id=RoofingTiles002), 2026-11-27 |
| `bark.*` | Bark012 (1K) | ambientCG (https://ambientcg.com/view?id=Bark012), 2026-11-27 |
| `leafcard.webp` | LeafSet024 (Color + Opacity → RGBA, 3×3 잎 격자) | ambientCG (https://ambientcg.com/view?id=LeafSet024), 2026-11-27 |

원본은 2K JPG(Color·NormalGL·Roughness·AmbientOcclusion). 가까이서 보는 재질(마루·널빤지·통나무·기둥·회벽·돌)은 2026-12-01 디테일 단계부터
색 2048 JPG(q90, 모델 팔레트 쪽으로 평균색을 옮김)·법선 1024 WebP(OpenGL +Y)·ORM 512 PNG(R=AO, G=거칠기, B=0). 잔디·지붕널·나무껍질은 색 1024 그대로(멀리서 본다).
만드는 스크립트는 `tools/acg2assets2k.py`(저장소 밖, 규칙은 위 한 줄이 전부: 평균색 이동 세기 마루 0.6·널빤지 0.7·기둥 0.85·통나무 0.9·회벽 0.5·돌 0.35/0.45). 변형 키(`plank2`·`wood2`·`cream`·`stone2`·`grass2`)는
색만 있고 법선·거칠기는 원본 키 것을 같이 쓴다(`textures.py` FAMILY).

지붕널(`shingle`)은 2026-11-27 부터 슬레이트 사진(나무 지붕널 CC0 사진은 미러에 없었다; 0.5 타일/m, 비늘 한 장 약 20 cm). `leafcard.webp` 는 잎 나무의 네모 카드에 쓰는 유일한 알파 텍스처(`build_house.py` leaf_cards). 통나무(`log`)는 2026-11-24 부터 Wood095 를 어둡게 맞춘 것(다듬은 통나무 느낌).
