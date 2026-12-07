# poe-game-data

GGPK 원본에서 추출한 **Path of Exile 게임 데이터(JSON)**. 게임 버전별 디렉토리(`poe2/`, `poe1/`)로 관리한다.

> 데이터 저작권은 **Grinding Gear Games**에 있습니다. 비상업 목적이며, This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

## 구조
```
_index.json            # { schemaVersion, games, generatedAt, snapshot }
poe2/
  _index.json          # { gamePatch, langs, snapshot, ggpkIndexSha256, imageStrategy, generated, groups/.../itemIcons }
  assets/item-icons-manifest.json   # base item -> visual identity -> 로컬 원본 자산 해시 관계
  json/<group>/<class>/*.json   # 베이스 아이템 (5언어)
  skills/json/ActiveSkills.json
  uniques/json/uniques.json
  modifiers/records.json         # 모드 기록 한 벌(id → 기록) — 아래 「모드 풀 형식」
  modifiers/json/<class>.json    # 부위별 풀 — 원소는 참조 { id, weight, sources? }
  stat-rules.json                # 스탯 설명 규칙(한·영 갈래·값 조건·처리기) — 아래 「스탯 설명 규칙」 (poe1 도 같은 자리)
  dict/item-labels.json          # 아이템 「자세히 복사」 글의 게임 문구 Id 별 한·영 — 아래 「아이템 복사 글 문구」 (poe1 도 같은 자리)
poe1/
  _index.json          # { gamePatch, langs, snapshot, ggpkIndexSha256, imageStrategy, generated, groups/skills/uniques/modifiers }
  json/<group>/<class>/*.json   # 베이스 아이템 (5언어)
<game>/names/<lang>.json        # 파생: 영문명 -> 표시명 사전 (kr/tw/ru/jp) — dict/ 와 같이 경로 규약
poe1/mercenaries/*.json         # 용병 해시 -> 이름 사전 (poe1 전용) — 경로 규약
<game>/affix-names.json         # 아이템 이름에 붙는 접두·접미 이름의 한·영 짝 — 아래 「접두·접미 이름표」
types/index.d.ts
```

## 사용 (jsDelivr CDN)
```js
const DATA = 'https://cdn.jsdelivr.net/gh/west-duo/poe-game-data@<tag>'
const idx = await fetch(`${DATA}/poe2/_index.json`).then(r => r.json())
const wands = await fetch(`${DATA}/poe2/${idx.groups.weapons.Wand.jsonPath}`).then(r => r.json())
const name = wands[0].name[locale] ?? wands[0].name.en   // uniques는 en/kr만 — 폴백 필요
```

모든 발행은 **PoE1·PoE2를 한 스냅샷 태그로 함께 고정**한다. 게임별 태그는 만들지 않으며,
`_index.json.snapshot`과 jsDelivr의 `<tag>`는 같아야 한다. 한 게임의 생성·검증이 실패하면 데이터 교체,
태그와 소비자 갱신을 모두 중단한다.

태그는 poe-ggpk-extractor 의 `npm run release:tag -- <tag>` 로만 붙인다 — 세 `_index.json` 의
snapshot 이 태그와 같은 커밋에만 붙는다. **`v2026.09.03` 은 이 규칙 이전에 손으로 붙은 태그라
snapshot 이 `v2026.08.30.1` 로 남아 있다**(08.30.1 대비 `poe1/mercenaries` 3파일만 다르다). 태그는
옮기지 않으므로 소비자 lock 에 쓰지 않는다 — 그 내용은 `v2026.09.15` 이후 태그에 들어 있다.

### PoE2 아이템 아이콘 매니페스트

PoE2 전체 base item의 `metadataId`와 `visualIdentityId`, 원본 DDS, 정규화 PNG의 SHA-256 관계는
`poe2/assets/item-icons-manifest.json`에 있다. 정규화 PNG와 ZIP은 `poe-ggpk-extractor`가 GGPK에서
로컬 빌드할 때만 만들며 Git, jsDelivr, GitHub Release에 게시하지 않는다. 매니페스트의 자산 경로와
해시는 로컬 생성물의 재현성과 파생 특징의 출처 검증에만 사용한다.

`audience: ["poe-loot-overlay"]`와 `distribution: "poe-loot-overlay-derived-only"`는 오버레이 빌드에서
생성한 임베딩·해시 같은 비가역 파생 특징만 연결한다는 정책이다. 다른 소비자에는 이미지 URL이나 원본
다운로드 코드를 연결하지 않고, 설치된 오버레이에도 원본 PNG 묶음을 포함하지 않는다.

**이름만 필요하면 클래스 JSON 대신 `names/` 사전을 쓴다** (poe1 6MB·poe2 5MB → 언어 파일 1개 ≈ 62KB gzip).
`dict/` 와 마찬가지로 `_index.json` 에 등록되지 않는 **경로 규약**이다 — 언어 목록은 `idx.langs` 로 얻는다:
```js
const names = await fetch(`${DATA}/poe1/names/kr.json`).then(r => r.json())
const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ')   // 키 정규화 규칙 (필수)
names[norm('Crusader Chainmail')]   // '십자군 사슬 갑옷'  — 원본 표기 흔들림도 흡수
names[norm('Plate Vest')] ?? 'Plate Vest'   // 영문과 같은 값은 미수록 — 영문 폴백
```
스탯·드랍레벨·통화 설명 등이 필요하면 기존 `groups[*][*].jsonPath` 경로를 그대로 쓴다.

### poe1 유니크 분해 먼지 (`dust`)

`dust.value` 는 **계수**다 — 그대로 "먼지 N개"로 표기하면 2,000배 틀린다. 아이템 레벨 84 기준으로 환산한다:

```js
const uniques = await fetch(`${DATA}/poe1/uniques/json/uniques.json`).then(r => r.json())
const dustAtIlvl84 = (d, quality = 0) => Math.round(d.value * 2000 * (1 + quality * 0.02))

const bow = uniques.find(u => u.name.en === "Lioneye's Glare")   // dust.value 683
dustAtIlvl84(bow.dust, 20)   // 1,912,400  — 무기·방어구는 퀄리티 20 적용
const belt = uniques.find(u => u.name.en === 'Headhunter')       // dust.value 891.16
dustAtIlvl84(belt.dust)      // 1,782,320  — 허리띠·반지·목걸이는 퀄리티가 없어 q0
belt.dust ?? '분해 대상 아님'  // 1,428개 중 2개는 null
```

- **ilvl 84 기준 참고값으로 쓴다** (2026-07-27 결정). 다른 레벨의 곡선은 dat 에 없고, 커뮤니티 계산기도
  전부 84 기준이라 실용상 충분하다 — 곡선을 인게임 실측으로 채우는 것은 범위 밖이다.
- `ruthless` 는 무자비 리그 계수(일반 리그와 값이 크게 다르다).
- 출처는 GGPK `VillageUniqueDisenchantValues` 로, **현행 패치 기준**이다. 널리 쓰이는 커뮤니티 목록은
  3.25 스냅샷이라 일부 값이 낡았다(예: Kaom's Primacy 6.74 → 32.35).

### poe1 용병 해시 사전 (`mercenaries/`)

거래 API 는 용병 매물의 스킬·보조젬을 **해시로만** 준다. 이 사전이 그 해시를 이름으로 되돌린다.
`dict/`·`names/` 와 같이 `_index.json` 에 등록되지 않는 **경로 규약**이다.

```js
const M = `${DATA}/poe1/mercenaries`
const [skills, supports, builds] = await Promise.all(
  ['skills', 'supports', 'builds'].map(f => fetch(`${M}/${f}.json`).then(r => r.json())))

// 거래 응답: {"Build":"Manyshot", "mercenarySkills":[{"hash":11495,"supports":[{"hash":28416,"tier":3}]}]}
skills[11495].name.kr                    // '얼음 화살'
supports[28416].name.kr                  // '상위 공격 시 원소 피해'
supports[28416].tier                     // 3 — 거래의 tier 와 같은 값
builds['Manyshot'].skillPools.skill1     // [11495, 58425] — 이 빌드는 항상 이 스킬을 받는다
```

- **키의 근거**: GGPK `MercenarySkills.HASH16`/`MercenarySupports.HASH16` 이 GGG 거래 stat id 와 1:1 이고
  (스킬 272/272 · 보조 266/266 유일), `MercenarySupports.Variant` 가 곧 거래의 `tier` 다. `builds.json` 의
  키는 매물의 `Build` 속성값(영문 `BuildName`)이다.
- **`skillPools`**: `skill1` 은 항상 전부 부여되고 `skill2`/`skill3` 에서 `pick2`/`pick3` 개씩 뽑는다.
  65개 중 63개가 합계 6이고 예외는 `Frost Ambusher`(5)·`Bladereach`(1) 뿐이다.
- **`supports[].family`**: 한 스킬에 같은 계열이 두 번 붙지 않는다. 아트가 달라도 계열이 같으면 배타다
  (`Multiple Projectiles` I ↔ `Greater Multiple Projectiles` III). 후보를 셀 때 아트가 아니라 계열로 센다.
- **`gemIcon` 은 GGPK 내부 경로 문자열**이다 — 이미지는 저작권상 배포하지 않는다.
- **`_meta.supportCountSlots` 는 GGPK 값이 아니고, `max` 는 개수가 아니라 상한이다.**
  `MercenarySupportCounts` 는 등급 문자열(`Low`/`Medium`/`High`/`None`)만 담고 실제 슬롯 개수는
  클라이언트 하드코딩이라 dat 에 없다. 거래 매물 357건·슬롯 2,140개 실측에서 **Medium 의 32% ·
  High 의 27% 가 최빈값보다 적게** 채워져 있었고, 같은 용병 안에서도 스킬마다 달랐다(스킬 단위 개체차).
  "이 등급이면 N개"라는 기대값으로 쓰지 말고 `observed`(슬롯 수 → 건수) 분포를 볼 것.

## 모드 풀 형식 (v2026.11.30 부터 — `poe-game-data/mod-records@1`)
같은 모드 기록을 부위 파일마다 되풀이하지 않는다(jsDelivr 패키지 한도 50 MB — 모드 풀 12.6 → 6.1 MiB).
- `<game>/modifiers/records.json` = `{ format, game, effectLangs, noEffect?, count, inline, records: { <모드 id>: 기록 } }`.
  기록에는 부위마다 다른 칸(`weight`·`sources`)과 `effect` 가 없다. **효과 문장은 `stats[].text` 에만 있다** — 옛 `effect`
  는 `stats[].text[lang]` 을 줄바꿈으로 이은 것과 같다.
- `<game>/modifiers/json/<class>.json` 의 `buckets.<버킷>.<prefix|suffix>` 원소는 참조 `{ id, weight, sources? }` 이다.
  기록과 모양이 다른 원소(POE1 에센스 버킷 — 어느 에센스가 주는지를 담는다)는 옛 꼴 그대로이고 `stats` 가 있다.
- 펴는 규칙: 원소에 `stats` 가 있으면 그대로, 없으면 `{ id, ...records[id], ...원소 }`. 옛 `effect` 가 필요하면
  `effectLangs` 의 언어마다 `stats[].text` 를 이어 만든다(`noEffect` 에 든 id 는 원래 effect 가 없던 기록).
  정본·되돌리기 시험: poe-ggpk-extractor `lib/mod-records.mjs` · `test/mod-records.test.mjs`. 소비처 예: poe-exile-kr `tools/lib/mod-pool.mjs`.
- `_index.json` 의 `modifierRecords = { jsonPath, format, count }` 로 기록 파일을 찾는다.

## 고유 아이템 옵션 (v2026.11.30 부터)
GGPK 에는 고유 아이템 → 모드 연결이 없다(서버에만 있다). 「어느 고유가 어느 모드 ID 를 갖나」 만 Path of Building
Community(MIT)의 `src/Export/Uniques` 커밋 고정 사본에서 가져오고, 숫자 범위·문구(5언어)는 같은 GGPK 의 `Mods`·스탯 설명으로 그린다.
- `mods = { source: "<PoB 저장소>@<커밋>", implicits: [{ modId, lines }], explicits: [...], partial }` — `lines` 꼴은 베이스 `implicits` 와 같다
  (`{ stat, value, text }`, 여러 스탯이 한 문장이면 첫 줄에만 문장, 나머지 `null`).
- 지금 판(Current) 옵션만 싣는다. 부위·유산처럼 **고르는 변형에만 붙는 옵션, 모드 ID 가 아니거나 문장을 그릴 수 없는 줄(부여 스킬 등)은 빼고 `partial: true`**.
- PoB 에 없는 고유와 PoB 에 같은 이름이 둘 이상인 고유(Grand Spectrum 등)는 `mods: null`(지어내지 않는다). v2026.11.30: poe2 449 중 434 · poe1 1,442 중 1,334. 인용구(`flavour`)는 아직 없다.

## 스탯 설명 규칙 (`<game>/stat-rules.json` — `poe-game-data/stat-rules@1`)
`dict/stats.json` 은 숫자를 `#` 으로 바꾼 한·영 글 짝뿐이라, 값에 따라 문장이 바뀌는 줄(증가·감소, 단수·복수, 1 일 때 다른 글)과
이름 자리(스킬·몬스터 이름이 들어가는 줄)·여러 스탯이 한 문장인 줄을 되돌릴 수 없다. 이 파일은 게임의 스탯 설명 원문
(`Metadata/StatDescriptions/*.txt`)을 그대로 옮긴 규칙이다 — 스탯 id, 언어별 갈래, 값 조건, 글 틀, 값·이름을 바꾸는 처리기, 꼬리말.
한글 아이템 글에서 스탯 id 와 원래 값을 찾아 같은 값의 영문 문장을 고를 때 쓴다(예: poe-exile-kr 의 한글 아이템 붙여넣기).
- 겉: `{ format, game, ggpkIndexSha256, sources: { <원문 파일>: <sha256> }, langs: ["en","kr"], count, encoding: "br+base64", blocks }` —
  끝 개행 없는 한 줄 JSON. `ggpkIndexSha256` 은 같은 판 `<game>/_index.json` 의 값과 같다.
- `blocks` 는 Base64 → Brotli 풀기 → UTF-8 JSON `{ blocks, en, kr }`. 안쪽 블록 `{ file, stats, en, kr }` 의 갈래에는 `text` 가 빠져 있고,
  언어별 문장 배열(`en`·`kr`)을 앞에서부터 하나씩 같은 언어의 갈래 순서대로 넣으면 원래 규칙이 된다. 풀린 블록 수 = `count`.
- 갈래: `{ conds, text, handlers: [[스탯 번호, 처리기]], tail?, reminder?, canonical? }`. `kr` 이 빈 블록은 영문만 있는 스탯이다.
  같은 스탯 묶음이 여러 파일에 나오면 모두 실었다 — 사전과 같은 우선순위는 먼저 나온 묶음이다.
- 정본·풀기·사용 예: poe-ggpk-extractor `build-stat-rules.mjs` · `lib/stat-rules-codec.mjs`(`decodeStatRules`) · 그 README 「스탯 설명 규칙」.

## 아이템 복사 글 문구 (`<game>/dict/item-labels.json`)
한국어 클라이언트의 아이템 「자세히 복사」(Ctrl+Alt+C) 글에 나오는 게임 문구 — 머리 줄(`{ 고유 속성 부여 — 능력치  — 20% 증가 }`),
기폭제 품질 줄(`퀄리티 (능력치 속성 부여)`), 줄 끝 표시(` — 변경이 불가능한 값`), 요구 사항·반경 같은 속성 줄 이름 — 의 한·영 짝이다.
같은 글이 여러 뜻으로 쓰이므로(「중간」) 한→영 한 줄 사전이 아니라 원천 Id 별로 싣는다.
- `{ strings: { <ClientStrings Id>: { en, kr } }, modTags: { <Tags Id>: { en, kr } }, qualityTypes: { <AlternateQualityTypes Id>: { en, kr } } }`
- `strings` — `ModDescriptionLine*`(머리·등급·단계 꼬리)·`JewelRadius*` 와 고른 Id(품질 증가분 `AlternateQualityModIncreaseText`,
  줄 끝 `DescriptionLabelFixedValueStat`, 요구 사항 `ItemRequirementsLabel`·`ItemPopupRequirements` 등). 서식·링크 표기는 뗐고 앞뒤 빈칸
  (` (Tier: {0})`)과 `{0}` 자리는 원문 그대로다.
- `modTags` — 옵션 분류 표시명(능력치=Attribute 등). poe1 은 `Tags.Name`, poe2 는 `Tags.DisplayString` 에서 온다.
- `qualityTypes` — 기폭제·품질 종류 줄(`AlternateQualityTypes.Description`).
- 정본: poe-ggpk-extractor `lib/item-labels.mjs` · `build-client-strings.mjs`. 소비처 예: poe-exile-kr 의 한글 아이템 붙여넣기.

## 접두·접미 이름표 (`<game>/affix-names.json` — `poe-game-data/affix-names@1`, v2026.12.07 부터)
마법 아이템 이름(「Seething Divine Life Flask of Staunching」)의 앞뒤에 붙는 이름만 모은 한·영 짝이다. 모드 풀(`modifiers/`)에 없는
옛 시즌 모드(출현 가중치 0)·작업대 제작·장막 해제·짐승 부적의 이름도 있다. 모드의 수치·문장은 없다. 두 게임의 모양은 같고 쓰임 번호는 다르다.
```
{ format, game, gamePatch,
  domains: { <쓰임>: { itemClasses: [<ItemClasses Id>], bases?: { <ItemClasses Id>: [영문 기본 아이템 이름] } } | { added: true } },
  names: { <쓰임>: { prefix: { <영문>: <한글> }, suffix: { <영문>: <한글> } } },
  conflicts: [{ domain, side, en, kr: [{ text, ids: [모드 Id], tags: [출현 태그] }] }] }
```
- **쓰임**은 `Mods.Domain` 번호다(poe1: 1 장비 · 2 플라스크 · 10 주얼 · 13 심연 주얼 · 21 스킬 군 주얼 · 35 짐승 부적 …). 같은 영문이라도 쓰임마다
  한글이 다를 수 있다 — 「of the Slayer」는 심연 주얼에서 「- 처형자」, 짐승 부적에서 「- 슬레이어」다. 쓰임을 합쳐 한 표로 만들지 않는다.
- **찾는 순서**: 아이템 종류(`itemClasses`)로 쓰임을 정하고 그 쓰임의 이름을 먼저 본다. `bases` 가 있는 종류는 기본 아이템 이름까지 봐야
  갈린다(`Jewel` 은 주얼 10 과 스킬 군 주얼 21). 없으면 `added: true` 인 쓰임(poe1: 작업대 제작 9 · 화석 16 · 장막 26 · 장막 해제 28 · 용병 41 ·
  두카트 제작 42 — 다른 아이템에 나중에 붙는 것)을 본다. 다른 쓰임의 이름을 빌리지 않는다: 「of Adrenaline」은 센티널(30)에만 있고
  플라스크 이름으로는 게임 파일에 없다.
- **poe2 의 쓰임**: 1 장비 · 2 플라스크와 호신부 · 6 경로석 · 8 성소 유물 · 11 주얼 · 34 서판 등이고, `added` 는 28 모독과 poe1 에서 남은 10·27 이다.
  주얼은 쓰임이 하나라 `bases` 가 없다. 「of Rapidity」는 장비(1)에서 「- 신속함」, 주얼(11)에서 「- 신속」이다.
- 접두·접미 양쪽에 다 있는 이름(`Upgraded`·`of the Order`)은 양쪽에 싣는다. 한글은 게임 원문 그대로다(접미는 「- 출혈 면역」 꼴).
- 쓰임·자리·영문이 같은데 한글이 둘 이상인 이름은 `names` 에 없고 `conflicts` 에만 있다(v2026.12.07 poe1: `Chaining`·`Profane`·`Chosen`.
  poe2: 장비의 `Cobalt`·`Infernal`·`Precise`·`Robust`·`Runic`·`Ruthless`·`Sanguine`, 경로석의 `Precise`, 주얼의 `Burning`).
  한글마다 그 한글을 쓰는 모드 Id(`ids`)와 가중치가 0 보다 큰 출현 태그(`tags`)가 있다. 아이템의 모드 Id 를 알면 `ids` 로, 모르면 기본 아이템의
  종류·`tags` 로 가른다. `tags` 가 빈 쪽은 저절로 붙지 않는 모드다.
  poe2 주얼의 `Burning` 은 종류(`Jewel`)까지 같아 기본 아이템의 태그(`json/` 의 `tags` — Ruby `strjewel`, Time-Lost Ruby `str_radius_jewel`)를 봐야 갈린다. 게임 파일에 한글이 없는 이름은 싣지 않는다.
- 결합된 아이템의 앞 글 「결합된 {0}」은 `poe1/name-templates.json` 의 `SynthesisedItem` 이다. `{0}` 에는 접두·접미까지 붙은 이름 전체가 들어간다.
- 정본: poe-ggpk-extractor `lib/affix-names.mjs`(쓰임을 고르는 규칙과 까닭). 소비처 예: poe-exile-kr 웹 PoB 의 마법 아이템 이름.

## 데이터 범위 / 한계
- **poe2**: 베이스 4,872 · 스킬 735 · 보조젬 611 · 고유 449, 아이콘 관계 4,872/4,872
  (내용 중복 제거 자산 2,615개, 텍스트 5언어)
- **poe1**: 베이스 5,213 · 스킬 997 · 고유 1,429 · modifier 32클래스. 무기 spec은 `attackTime`(초),
  방어구는 `{min,max}` 범위(poe1 dat 구조 차이).
- **JSON/Git에는 이미지 미포함** — `image` 필드는 계속 `null`. PoE2 아이콘 PNG는 extractor의 로컬
  작업 산출물로만 유지하고, 오버레이에는 임베딩·해시 같은 파생 특징만 포함한다. 데이터 저작권과
  비제휴 고지는 그대로 적용된다.
- uniques: 이름·부위 5언어. **옵션(`mods`)은 v2026.11.30 부터** — 아래 「고유 아이템 옵션」.
- **`dust` (poe1 uniques 전용)**: 킹스마치 분해 먼지 **계수**이지 최종 먼지량이 아니다. 1,428개 중
  1,426개 보유(분해 대상 아닌 2개는 `null`), poe2 배출본엔 필드 자체가 없다. 환산은 아래 참조.
- `names/`: 베이스+스킬의 영문명 기준 파생 사전(poe1 4,415 · poe2 4,968 고유명). 같은 영문명에 다른
  언어값을 가진 레거시·변형 행(poe1 18 · poe2 86)은 **`groups` 순회 순서상 처음 것이 이긴다**.
  데이터 갱신 후 poe-ggpk-extractor 에서 `npm run build:names` · `build:names:poe1` 로 재생성한다(멱등).
- `mercenaries/` (poe1 전용): 빌드 65 · 스킬 272 · 보조젬 266, 5언어. `_meta.supportCountSlots` 만
  GGPK 가 아닌 **인게임 실측 추정치**다(위 참조). 재생성은 poe-ggpk-extractor 에서
  `npm run extract:poe1:merc` → `npm run build:merc:poe1`.
