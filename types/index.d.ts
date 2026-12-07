export type Lang = 'en' | 'kr' | 'tw' | 'ru' | 'jp';
export type LocalizedString = Partial<Record<Lang, string>>;

export interface RootIndex {
  schemaVersion: string;
  games: string[];
  generatedAt: string;
  /** PoE1·PoE2 및 모든 파생 데이터가 함께 고정되는 단일 전역 태그 */
  snapshot: string;
}

export interface ClassEntry { jsonPath: string; count: number; sampleName: string; className?: LocalizedString; }
export interface FlatEntry { jsonPath: string; count: number; }
export interface ModifierEntry {
  jsonPath: string;
  className: LocalizedString;
  prefixCount: number;
  suffixCount: number;
  totalCount: number;
  buckets: string[];
}
export interface ModifierRecordsEntry { jsonPath: string; format: 'poe-game-data/mod-records@1'; count: number; }
/** 모드 효과 한 줄 — 문장은 여기에만 있다(옛 effect = stats[].text[lang] 을 줄바꿈으로 이은 것). */
export interface ModStatLine {
  stats: { stat: string; valueRange: [number, number] }[];
  value?: string;
  text: Partial<Record<Lang, string | null>>;
}
/** records.json 의 기록 — 부위마다 다른 칸(weight·sources)과 effect 는 없다. 그 밖의 칸은 게임·버킷마다 더 있을 수 있다. */
export interface ModRecord {
  affixType?: string;
  tier?: number;
  valueRanges?: [number, number][];
  name?: LocalizedString;
  group?: string[];
  stats: ModStatLine[];
  [key: string]: unknown;
}
/** 부위 파일 buckets 원소 — 참조이거나, 기록과 모양이 달라 그대로 둔 원소(stats 가 있다 — POE1 에센스 버킷). */
export type ModPoolEntry = { id: string; weight?: number; sources?: unknown[] } | (ModRecord & { id: string });
export interface ModifierRecordsFile {
  format: 'poe-game-data/mod-records@1';
  game?: 'poe1' | 'poe2';
  /** 옛 effect 를 다시 만들 언어 */
  effectLangs: Lang[];
  /** 원래 effect 가 없던 기록 id */
  noEffect?: string[];
  count: number;
  /** 참조로 바꾸지 않고 그대로 둔 원소 수 */
  inline: number;
  records: Record<string, ModRecord>;
}
/** `<game>/stat-rules.json` — 스탯 설명 규칙(README 「스탯 설명 규칙」). blocks 는 br+base64 로 묶은 { blocks, en, kr }. */
export interface StatRulesFile {
  format: 'poe-game-data/stat-rules@1';
  game: 'poe1' | 'poe2';
  /** 같은 판 `<game>/_index.json` 의 ggpkIndexSha256 */
  ggpkIndexSha256: string;
  /** 원문 파일(Metadata/StatDescriptions/…) → 줄 끝을 LF 로 맞춘 SHA-256 */
  sources: Record<string, string>;
  langs: ['en', 'kr'];
  /** 풀린 블록 수 */
  count: number;
  encoding: 'br+base64';
  blocks: string;
}
/** 풀린 규칙의 갈래 하나 — 원문 순서. */
export interface StatRuleBranch {
  /** 스탯 순서대로 나눈 원문 조건 토큰(예: ["1|#", "!0"]) */
  conds: string[];
  /** 자리 번호·부호 서식·링크 표기를 품은 글 틀(원문의 \n 은 실제 줄바꿈) */
  text: string;
  /** [0부터 센 스탯 번호, 처리기 이름] — 줄에 나온 순서 */
  handlers: [number, string][];
  /** 꼬리가 있을 때만 — 원문 토큰 전부 */
  tail?: string[];
  /** reminderstring 뒤의 이름들 */
  reminder?: string[];
  /** canonical_line·canonical_stat 이 있으면 true */
  canonical?: true;
}
/** `<game>/dict/item-labels.json` — 아이템 「자세히 복사」 글의 게임 문구(README 「아이템 복사 글 문구」). 원천 Id 별 한·영. */
export interface ItemLabelPair { en: string; kr: string; }
export interface ItemLabelsFile {
  /** ClientStrings Id → 문구(ModDescriptionLine*·JewelRadius*·고른 Id). 앞뒤 빈칸과 {0} 자리는 원문 그대로 */
  strings: Record<string, ItemLabelPair>;
  /** Tags Id → 옵션 분류 표시명(poe1 Tags.Name, poe2 Tags.DisplayString) */
  modTags: Record<string, ItemLabelPair>;
  /** AlternateQualityTypes Id → 기폭제·품질 종류 줄 */
  qualityTypes: Record<string, ItemLabelPair>;
}
/** 접두·접미 이름표 `<game>/affix-names.json` — README 「접두·접미 이름표」. 키 <쓰임>은 Mods.Domain 번호. */
export interface AffixNamesFile {
  format: 'poe-game-data/affix-names@1';
  game: 'poe1' | 'poe2';
  gamePatch: string;
  /** added = 기본 아이템이 없고 다른 쓰임의 아이템에 나중에 붙는다. bases 는 종류만으로 쓰임을 못 가르는 것만. */
  domains: Record<string, { itemClasses: string[]; bases?: Record<string, string[]> } | { added: true }>;
  /** 영문 이름 → 한글 이름(접미는 「- 출혈 면역」 꼴) */
  names: Record<string, { prefix: Record<string, string>; suffix: Record<string, string> }>;
  /** 한글이 갈려 names 에 싣지 않은 이름. ids = 그 한글을 쓰는 모드 Id, tags = 그 모드들의 가중치가 0 보다 큰 출현 태그 */
  conflicts: { domain: number; side: 'prefix' | 'suffix'; en: string; kr: { text: string; ids: string[]; tags: string[] }[] }[];
}
/** 풀린 규칙 블록 하나 — 원문 파일의 description 하나. kr 이 비면 영문만 있는 스탯이다. */
export interface StatRuleBlock {
  file: string;
  stats: string[];
  en: StatRuleBranch[];
  kr: StatRuleBranch[];
}
export interface ItemIconSummary {
  totalItems: number;
  ready: number;
  noVisualIdentity: number;
  noDds: number;
  decodeFailed: number;
  uniqueAssets: number;
}
export interface ItemIconIndexEntry {
  manifestPath: string;
  /** 원본 아이콘은 extractor의 로컬 빌드 작업공간에서만 생성한다. */
  source: 'local-ggpk-build';
  /** 공개 저장소에는 관계/해시만 두고 오버레이에는 파생 특징만 번들한다. */
  distribution: 'poe-loot-overlay-derived-only';
  audience: ['poe-loot-overlay'];
  summary: ItemIconSummary;
}
export interface GameIndex {
  gamePatch: string;
  langs: Lang[];
  /** 루트와 반드시 같은 PoE1·PoE2 공통 snapshot */
  snapshot: string;
  imageStrategy: 'none' | 'cdn' | 'bundled' | 'derived-features';
  generated: string;
  /**
   * 이 게임 데이터를 뽑은 GGPK(Bundles2/_.index.bin sha256). poe-ggpk-extractor release:full 이 넣는다 —
   * 모든 파일이 이 한 추출에서 나왔다는 표식이다(v2026.10.13.1 부터). 같은 게임의 stat-source.json 과 같은 값이다.
   */
  ggpkIndexSha256?: string;
  groups: Record<string, Record<string, ClassEntry>>;
  // Optional — a game may ship base items only for now (e.g. poe1 currently omits these).
  skills?: FlatEntry;
  supportGems?: FlatEntry;
  uniques?: FlatEntry;
  modifiers?: Record<string, ModifierEntry>;
  /** v2026.11.30 부터 — 모드 기록 한 벌의 자리. 부위 파일 원소는 이 기록을 가리키는 참조다(ModifierRecordsFile). */
  modifierRecords?: ModifierRecordsEntry;
  /** poe2 전용. 원본 PNG는 로컬 생성물이고 공개 데이터에는 관계/해시만 있다. */
  itemIcons?: ItemIconIndexEntry;
}

export type ItemIconStatus = 'ready' | 'no-visual-identity' | 'no-dds' | 'decode-failed';
export interface ItemIconRelation {
  itemId: string;
  metadataId: string;
  visualIdentityId: string | null;
  names: { en: string; kr: string | null };
  sourceDds: string | null;
  assetSha256: string | null;
  status: ItemIconStatus;
}
export interface ItemIconAsset {
  path: string;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
}
export interface Poe2ItemIconManifest {
  schemaVersion: 1;
  game: 'poe2';
  audience: ['poe-loot-overlay'];
  gamePatch: string;
  summary: ItemIconSummary;
  items: ItemIconRelation[];
  assets: Record<string, ItemIconAsset>;
}

/**
 * `<game>/names/<lang>.json` — normalized English name -> localized display name.
 * Derived artifact built by poe-ggpk-extractor (`npm run build:names[:poe1]`).
 *
 * Like `dict/`, it is addressed by path convention and is NOT listed in `_index.json`
 * (that file is regenerated wholesale by gen-index/export, so a registered node would be
 * silently dropped on the next refresh). Enumerate languages from `GameIndex.langs`.
 *
 * Key: `en.trim().toLowerCase().replace(/\s+/g, ' ')` — consumers must normalize lookups the
 * same way. Entries whose localized value equals the English name are omitted; fall back to it.
 */
export type NameDictionary = Record<string, string>;

/**
 * `poe1/mercenaries/*.json` — 용병(Mercenary) 해시 사전. poe1 전용.
 *
 * 거래 API 가 용병 매물을 `mercenarySkills: [{hash, supports: [{hash, tier}]}]` 형태로만 주고
 * `Build` 속성은 영문 빌드명이라, 사람이 읽으려면 이 사전이 필요하다. 키의 근거는 GGPK
 * `MercenarySkills.HASH16` / `MercenarySupports.HASH16` 이 GGG 거래 stat id 와 1:1 이라는 것이며,
 * `MercenarySupports.Variant` 가 곧 거래 응답의 `tier` 다.
 *
 * `dict/`·`names/` 와 같이 **경로 규약**이고 `_index.json` 에 등록되지 않는다.
 * poe-ggpk-extractor 의 `npm run build:merc:poe1` 이 생성한다.
 */
export interface MercenarySkillEntry {
  name: LocalizedString;
  /** 보조젬 슬롯 **등급** (`Low`/`Medium`/`High`/`None`) — 실제 개수는 `MercenaryMeta` 참조 */
  supportCount: 'Low' | 'Medium' | 'High' | 'None';
  /** GGPK MercenarySkillFamilies.Id. 대부분 null */
  family: string | null;
  /** 이 스킬에 붙을 수 있는 보조젬 해시 (`supports.json` 키) */
  possibleSupports: number[];
}
export interface MercenarySupportEntry {
  /** GGPK MercenarySupports.Id (예: "EleDamageWithAttacksHigh") */
  id: string;
  name: LocalizedString;
  /** 거래 응답의 `tier` 와 같은 값 (1~3) */
  tier: 1 | 2 | 3;
  /**
   * 계열. **한 스킬에 같은 계열이 두 번 붙지 않는다** — 아트가 달라도 계열이 같으면 배타다
   * (예: Multiple Projectiles I 과 Greater Multiple Projectiles III). null 은 각자 독립 계열.
   */
  family: string | null;
  /** GGPK 내부 DDS 경로. 이미지 자체는 저작권상 배포하지 않는다 */
  gemIcon: string | null;
  stats: Array<{ id: string; value: number }>;
}
export interface MercenaryBuildEntry {
  /** GGPK MercenaryBuilds.Id (예: "EleBowRangerClones") */
  archetype: string;
  hash: number;
  name: LocalizedString;
  /** GGPK MercenaryClasses.Id */
  class: string;
  /** GGPK MercenaryAttributes.Id (예: "Dex", "StrInt") */
  attribute: string;
  infamous: boolean;
  /**
   * `skill1` 은 항상 전부 부여되고, `skill2`/`skill3` 에서 각각 `pick2`/`pick3` 개를 뽑는다.
   * 합계는 65개 빌드 중 63개가 6이고 예외는 Frost Ambusher(5)·Bladereach(1) 뿐이다.
   * 값은 `skills.json` 의 키(해시).
   */
  skillPools: { skill1: number[]; skill2: number[]; skill3: number[]; pick2: number; pick3: number };
  /** 착용 가능 아이템 클래스 (ItemClasses.Id) */
  wieldableTypes: string[];
}
export interface MercenaryMeta {
  gamePatch: string | null;
  generated: string;
  langs: Lang[];
  source: string;
  hashKey: string;
  counts: { builds: number; skills: number; supports: number };
  /**
   * **GGPK 추출값이 아니라 거래 매물 실측치다.** `MercenarySupportCounts` 는 등급 문자열만 담고
   * 실제 슬롯 개수는 클라이언트 하드코딩이라 dat 에 없다.
   *
   * **`max` 는 상한이지 개수가 아니다** — Medium 의 32% · High 의 27% 가 최빈값보다 적게 채워져
   * 있었고, 같은 용병 안에서도 스킬마다 달랐다(스킬 단위 개체차). "이 등급이면 N개"라는 기대값으로
   * 쓰면 안 된다. 실제 분포는 `observed`(슬롯 수 → 건수)를 볼 것.
   */
  supportCountSlots: {
    source: 'observed-estimate';
    semantics: 'upper-bound';
    note: string;
    observedAt: string;
    observedFrom: string;
    values: Record<string, { max: number; mode: number; observed: Record<string, number> }>;
  };
}
/** `mercenaries/skills.json` · `supports.json` — 키는 해시(문자열화된 정수) */
export type MercenarySkillDictionary = Record<string, MercenarySkillEntry>;
export type MercenarySupportDictionary = Record<string, MercenarySupportEntry>;
/** `mercenaries/builds.json` — 키는 거래 아이템의 `Build` 속성값(영문 BuildName) */
export type MercenaryBuildDictionary = Record<string, MercenaryBuildEntry>;

export interface BaseItem {
  id: string;
  /** poe2 base item에 보존되는 BaseItemTypes.Id. poe1에는 아직 없을 수 있다. */
  metadataId?: string;
  /** poe2 base item의 ItemVisualIdentity.Id. 연결이 없으면 null. */
  visualIdentityId?: string | null;
  classId: string;
  className: LocalizedString;
  name: LocalizedString;
  dropLevel: number;
  image: string | null;
  /**
   * poe1 점술 카드만 있다 — 카드 앞면 그림 이름(GGPK DivinationCardArt.ArtFile 끝 이름, 예 "TheDoctor"). GGG CDN
   * `https://web.poecdn.com/image/divination-card/<cardArt>.png` 와 같다(v2026.11.17 에서 470장·그림 469개 전수 확인).
   * 카드 베이스 그림(ItemVisualIdentity)은 모든 카드가 같은 뒷면이라 카드를 가를 수 없다.
   */
  cardArt?: string;
  spec: unknown | null;
  currency: unknown | null;
  flavour: LocalizedString | null;
  implicits: unknown | null;
  /** GGPK Tags.Id 목록 (예: "str_armour"). 태그가 없으면 빈 배열 — poe1 5,213개 중 2,992개 보유 */
  tags?: string[];
  /** 젬 계열만 non-null (poe1 835개). 그 외 아이템은 null */
  gem?: { colour: string; isSupport: boolean; isVaal: boolean } | null;
}
export interface Skill {
  id: string;
  grantedEffect: string;
  name: LocalizedString;
  description: LocalizedString;
  image: string | null;
}
/**
 * 킹스마치(Settlers) 분해 먼지 **계수**. 최종 먼지량이 아니다.
 * 아이템 레벨 84 기준 먼지 = `value * 2000`, 퀄리티는 1당 +2%(20% -> *1.4).
 *   dustAtIlvl84 = value * 2000 * (1 + quality * 0.02)
 * **ilvl 84 기준 참고값**이다 — 다른 레벨의 곡선은 dat 에 없다(2026-07-27 결정, 실측은 범위 밖).
 * poe1 전용. 분해 대상이 아닌 소수 유니크는 null.
 */
export interface UniqueDust {
  /** 일반 리그 계수 */
  value: number;
  /** 무자비(Ruthless) 리그 계수 */
  ruthless: number;
}
export interface UniqueModLine { stat: string; value: string; text: Partial<Record<Lang, string | null>>; }
export interface UniqueModGroup { modId: string; lines: UniqueModLine[]; }
/** 고유 아이템 옵션 — 어느 모드인지는 PoB(source), 값·문구는 GGPK. 고르는 변형에만 붙는 옵션을 뺐으면 partial. */
export interface UniqueMods { source: string; implicits: UniqueModGroup[]; explicits: UniqueModGroup[]; partial: boolean; }
export interface Unique {
  id: string;
  name: LocalizedString;
  baseItem: { category: LocalizedString; categoryId: string };
  art: { ivId?: string; dds: string } | null;
  image: string | null;
  flavour: LocalizedString | null;
  /** v2026.11.30 부터. PoB 에 없는 고유는 null. */
  mods: UniqueMods | null;
  /** poe1 전용 — poe2 배출본에는 이 필드가 없다 */
  dust?: UniqueDust | null;
}
