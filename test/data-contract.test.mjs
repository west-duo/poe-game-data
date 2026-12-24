import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brotliDecompressSync } from 'node:zlib';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// 스탯 설명 규칙(README 「스탯 설명 규칙」) — 판의 GGPK 와 같은 출처이고, 풀면 겉에 적힌 수만큼 블록과 문장이 맞아야 한다.
for (const game of ['poe1', 'poe2']) {
  test(`${game} 스탯 설명 규칙은 같은 판의 GGPK 에서 나왔고 풀면 블록·문장 수가 맞는다`, () => {
    const doc = readJson(`${game}/stat-rules.json`);
    assert.equal(doc.format, 'poe-game-data/stat-rules@1');
    assert.equal(doc.game, game);
    assert.equal(doc.ggpkIndexSha256, readJson(`${game}/_index.json`).ggpkIndexSha256);
    assert.deepEqual(doc.langs, ['en', 'kr']);
    assert.equal(doc.encoding, 'br+base64');
    assert.ok(Object.keys(doc.sources).length > 0);
    for (const sha of Object.values(doc.sources)) assert.match(sha, /^[a-f0-9]{64}$/);
    const { blocks, en, kr } = JSON.parse(brotliDecompressSync(Buffer.from(doc.blocks, 'base64')).toString('utf8'));
    assert.equal(blocks.length, doc.count);
    assert.ok(doc.count > 10_000, `블록이 ${doc.count}개뿐입니다`);
    for (const [lang, texts] of [['en', en], ['kr', kr]]) {
      assert.equal(blocks.reduce((sum, block) => sum + block[lang].length, 0), texts.length, `${lang} 문장 수`);
    }
    for (const block of blocks) {
      assert.ok(Object.hasOwn(doc.sources, block.file), `출처에 없는 파일 ${block.file}`);
      assert.ok(block.stats.length > 0);
      for (const rule of [...block.en, ...block.kr]) {
        assert.equal(rule.conds.length, block.stats.length);
        for (const [slot] of rule.handlers) assert.ok(slot >= 0 && slot < block.stats.length);
      }
    }
    // 한글 갈래가 있는 블록이 대부분이어야 한다(한글 묶음을 놓치면 조용히 영문만 남는다).
    assert.ok(blocks.filter((block) => block.kr.length).length / blocks.length > 0.95);
  });

  // 아이템 복사 글 문구(README 「아이템 복사 글 문구」) — 머리·품질·분류 짝이 모두 있어야 한글 자세히 복사를 되돌릴 수 있다.
  test(`${game} 아이템 복사 글 문구는 Id 별 한·영 짝이고 필수 머리가 있다`, () => {
    const labels = readJson(`${game}/dict/item-labels.json`);
    assert.deepEqual(Object.keys(labels).sort(), ['modTags', 'qualityTypes', 'strings']);
    for (const [section, min] of [['strings', 30], ['modTags', 15], ['qualityTypes', 10]]) {
      const entries = Object.entries(labels[section]);
      assert.ok(entries.length >= min, `${section} ${entries.length}개`);
      for (const [id, pair] of entries) {
        assert.deepEqual(Object.keys(pair).sort(), ['en', 'kr'], `${section}.${id}`);
        assert.ok(pair.en.trim() && pair.kr.trim(), `${section}.${id}`);
      }
    }
    for (const id of ['ModDescriptionLinePrefix', 'ModDescriptionLineSuffix', 'ModDescriptionLineImplicit', 'ModDescriptionLineUnique',
      'ModDescriptionLineTier', 'DescriptionLabelFixedValueStat', 'AlternateQualityModIncreaseText']) {
      assert.ok(Object.hasOwn(labels.strings, id), id);
    }
    assert.equal(labels.strings.ModDescriptionLineTier.en, ' (Tier: {0})');
    assert.equal(labels.modTags.attribute.en, 'Attribute');
  });
}

// 접두·접미 이름표(README 「접두·접미 이름표」) — 쓰임을 섞거나 모드 풀의 이름을 놓치면 소비처가 조용히 틀린 한글을 낸다.
for (const game of ['poe1', 'poe2']) {
  test(`${game} 접두·접미 이름표는 쓰임마다 갈려 있고 모드 풀의 이름을 모두 담는다`, () => {
    const doc = readJson(`${game}/affix-names.json`);
    assert.equal(doc.format, 'poe-game-data/affix-names@1');
    assert.equal(doc.game, game);
    assert.equal(doc.gamePatch, readJson(`${game}/name-templates.json`).gamePatch);
    assert.deepEqual(Object.keys(doc.names), Object.keys(doc.domains));
    for (const [domain, info] of Object.entries(doc.domains)) {
      assert.ok(info.added === true || info.itemClasses.length > 0, `쓰임 ${domain}`);
      assert.deepEqual(Object.keys(doc.names[domain]), ['prefix', 'suffix']);
      for (const side of ['prefix', 'suffix']) {
        for (const [en, kr] of Object.entries(doc.names[domain][side])) assert.ok(en.trim() && /[가-힣]/.test(kr), `${domain}.${side}.${en}`);
      }
    }
    for (const { domain, side, en, kr } of doc.conflicts) {
      assert.ok(kr.length > 1, en);
      for (const { text, ids, tags } of kr) assert.ok(/[가-힣]/.test(text) && ids.length > 0 && Array.isArray(tags), en);
      assert.ok(!Object.hasOwn(doc.names[domain][side], en), `한글이 갈린 ${en} 이 names 에도 있다`);
    }
    // 모드 풀에 실린 접두·접미 이름은 어느 쓰임엔가 같은 한글로 있어야 한다
    const known = new Set(Object.values(doc.names).flatMap(({ prefix, suffix }) => [...Object.entries(prefix), ...Object.entries(suffix)]).map((pair) => pair.join('\n')));
    for (const { en, kr } of doc.conflicts) for (const { text } of kr) known.add(`${en}\n${text}`);
    const missing = new Set(Object.values(readJson(`${game}/modifiers/records.json`).records)
      .filter(({ affixType, name }) => ['prefix', 'suffix'].includes(affixType) && name?.en && /[가-힣]/.test(name.kr ?? '') && !known.has(`${name.en.trim()}\n${name.kr.trim()}`)).map(({ name }) => name.en));
    assert.deepEqual([...missing], []);
  });
}

test('poe1 접두·접미 이름표에는 모드 풀에 없던 이름이 있고 짐승 부적은 심연 주얼과 갈린다', () => {
  const doc = readJson('poe1/affix-names.json');
  // 모드 풀에 없던 것들 — 옛 모드·작업대 제작·장막 해제, 그리고 장비와 한글이 다른 짐승 부적
  assert.ok(doc.names[2].suffix['of Staunching'] && doc.names[9].suffix['of Craft'] && doc.names[28].suffix['of the Order']);
  assert.deepEqual(doc.domains[35].itemClasses, ['AnimalCharm']);
  assert.notEqual(doc.names[35].suffix['of the Slayer'], doc.names[13].suffix['of the Slayer']);
});

test('poe2 접두·접미 이름표에는 모드 풀에 없던 이름이 있고 종류까지 같은 주얼은 출현 태그로 갈린다', () => {
  const doc = readJson('poe2/affix-names.json');
  assert.ok(doc.names[1].prefix["Valkyrie's"] && doc.names[11].prefix.Commanding);
  assert.notEqual(doc.names[1].suffix['of Rapidity'], doc.names[11].suffix['of Rapidity']);
  const burning = doc.conflicts.find(({ domain, en }) => domain === 11 && en === 'Burning');
  assert.equal(burning.kr.filter(({ tags }) => tags.includes('strjewel')).length, 1);
  assert.equal(burning.kr.filter(({ tags }) => tags.includes('str_radius_jewel')).length, 1);
  assert.ok(!burning.kr.some(({ tags }) => tags.includes('strjewel') && tags.includes('str_radius_jewel')));
});

function poe2BaseItems() {
  const index = readJson('poe2/_index.json');
  return Object.values(index.groups)
    .flatMap((classes) => Object.values(classes))
    .flatMap((entry) => readJson(path.join('poe2', entry.jsonPath)));
}

test('루트 스냅샷은 PoE1·PoE2를 한 태그로 고정한다', () => {
  const root = readJson('_index.json');
  assert.equal(root.schemaVersion, '1.1');
  assert.deepEqual(root.games, ['poe1', 'poe2']);
  assert.match(root.snapshot, /^v\d{4}\.\d{2}\.\d{2}(?:\.\d+)?$/);
  assert.equal(readJson('poe1/_index.json').snapshot, root.snapshot);
  assert.equal(readJson('poe2/_index.json').snapshot, root.snapshot);
});

test('PoE2 base item 5,365개는 기존 id와 별개인 안정 ID를 보존한다', () => {
  const items = poe2BaseItems();
  // 1.0.1.1.2: GGPK에서 추출한 발행 대상 아이템 수. 미발행 행을 포함한 metadata-index와는 다르다.
  assert.equal(items.length, 5_365);
  assert.equal(new Set(items.map((item) => item.metadataId)).size, items.length);
  for (const item of items) {
    assert.equal(typeof item.id, 'string');
    assert.match(item.metadataId, /^Metadata\/Items\//i);
    assert.equal(typeof item.visualIdentityId, 'string');
    assert.equal(item.image, null);
  }
});

test('PoE2 1.0 룬 이름 변경은 안정 ID를 유지하고 방패와 덫을 별도 분류한다', () => {
  const byMetadata = new Map(poe2BaseItems().map((row) => [row.metadataId, row]));
  const rune = byMetadata.get('Metadata/Items/SoulCores/RuneOlrothsLegacyHornsofBynden');
  assert.equal(rune.name.en, 'Legacy of Horns of Brynden');
  assert.equal(rune.name.kr, '브린덴의 뿔의 유산');
  assert.ok(![...byMetadata.values()].some((row) => row.name.en === 'Legacy of Horns of Bynden'));
  const index = readJson('poe2/_index.json');
  for (const [group, name, count] of [
    ['armour', 'TowerShield', 60], ['armour', 'Targe', 46],
    ['armour', 'CrestShield', 46], ['armour', 'Buckler', 52],
    ['weapons', 'TrapTool', 22],
  ]) {
    const entry = index.groups[group][name];
    assert.equal(entry.count, count, name);
    const rows = readJson(path.join('poe2', entry.jsonPath));
    assert.equal(rows.length, count, name);
    assert.ok(rows.every((row) => row.classId === name), name);
  }
});

test('알두르의 영웅담과 고대 액체 절망 관계를 서로 다른 원본 자산으로 고정한다', () => {
  const items = poe2BaseItems();
  const aldur = items.find((item) => item.name.en === "Aldur's Saga");
  const despair = items.find((item) => item.name.en === 'Ancient Liquid Despair');
  assert.deepEqual({
    id: aldur.id,
    metadataId: aldur.metadataId,
    visualIdentityId: aldur.visualIdentityId,
    kr: aldur.name.kr,
  }, {
    id: 'aldurs-saga',
    metadataId: 'Metadata/Items/Expedition/Expedition2LogbookSpecial',
    visualIdentityId: 'ExpeditionLogbookSpecialEndgame',
    kr: '알두르의 영웅담',
  });
  assert.equal(despair.metadataId, 'Metadata/Items/Currency/DistilledEmotionTimeLost7');
  assert.equal(despair.visualIdentityId, 'CurrencyTimeLostDistilledDespair');

  const manifest = readJson('poe2/assets/item-icons-manifest.json');
  const relations = new Map(manifest.items.map((item) => [item.metadataId, item]));
  const aldurIcon = relations.get(aldur.metadataId);
  const despairIcon = relations.get(despair.metadataId);
  assert.equal(aldurIcon.status, 'ready');
  assert.equal(despairIcon.status, 'ready');
  assert.notEqual(aldurIcon.assetSha256, despairIcon.assetSha256);
});

test('PoE2 아이콘 매니페스트는 완전하고 PNG 바이너리는 Git에 포함하지 않는다', () => {
  const index = readJson('poe2/_index.json');
  const manifest = readJson(path.join('poe2', index.itemIcons.manifestPath));
  assert.equal(index.imageStrategy, 'derived-features');
  assert.equal(index.itemIcons.source, 'local-ggpk-build');
  assert.equal(index.itemIcons.distribution, 'poe-loot-overlay-derived-only');
  assert.equal('releaseAssetPattern' in index.itemIcons, false);
  assert.deepEqual(index.itemIcons.audience, ['poe-loot-overlay']);
  assert.deepEqual(manifest.summary, {
    totalItems: 5_365,
    ready: 5_365,
    noVisualIdentity: 0,
    noDds: 0,
    decodeFailed: 0,
    uniqueAssets: 2_868,
  });
  const referenced = new Set(manifest.items.map((item) => item.assetSha256));
  assert.equal(referenced.size, Object.keys(manifest.assets).length);
  for (const [hash, asset] of Object.entries(manifest.assets)) {
    assert.equal(asset.sha256, hash);
    assert.equal(asset.path, `item-icons/${hash}.png`);
    assert.match(hash, /^[a-f0-9]{64}$/);
  }
  assert.equal(fs.existsSync('poe2/assets/item-icons'), false);
});
