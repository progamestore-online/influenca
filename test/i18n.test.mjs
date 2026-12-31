import test from 'node:test';
import assert from 'node:assert/strict';
import { languageNames, resolveLanguage,translate,hasTranslation } from '../public/i18n.js';
import { bioChoices,captionChoices,commentChoices,photoFilters,photoEffects,lightPresets,photoFinishes } from '../public/safe-content.js';
import { clothes,shots } from '../public/studio.js';
import { briefs,creatorTier } from '../public/briefs.js';

test('fixed translations cover curated game content without changing canonical choices',()=>{
  const choices=[...bioChoices,...captionChoices,...commentChoices,...photoFilters,...photoEffects,...lightPresets,...photoFinishes,
    ...Object.values(clothes).flat().map(([name])=>name), ...Object.values(shots).flat(),
    ...briefs.flatMap(brief=>[brief.title,brief.description,...brief.criteria.map(([,,label])=>label)]),
    ...[0,75,200,450,900].map(creatorTier),
    'Post','New post','Posted.','Photo preview','Clip preview','Skip this brief','Enter brief','Choose a comment'];
  for(const language of Object.keys(languageNames).filter(lang=>lang!=='en')){
    for(const choice of choices) assert.ok(hasTranslation(choice,language),language+': '+choice);
  }
  assert.equal(resolveLanguage('zh-CN'),'zh');
  assert.equal(resolveLanguage('ja-JP'),'ja');
  assert.equal(resolveLanguage('ko-KR'),'ko');
  assert.equal(resolveLanguage('fr-FR'),'en');
  assert.equal(translate(commentChoices[0],'zh'),'造型真棒！');
  assert.equal(commentChoices[0],'Great look!');
  assert.equal(translate('Unknown','ko'),'Unknown');
});
