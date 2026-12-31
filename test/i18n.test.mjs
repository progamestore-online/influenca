import test from 'node:test';
import assert from 'node:assert/strict';
import { languageNames, resolveLanguage,translate,hasTranslation } from '../public/i18n.js';
import { bioChoices,captionChoices,commentChoices,photoFilters,photoEffects,lightPresets,photoFinishes } from '../public/safe-content.js';
import { clothes,shots } from '../public/studio.js';
import { briefs,creatorTier } from '../public/briefs.js';
import {gradeKeys} from '../public/photo-grade.js';

test('fixed translations cover curated game content without changing canonical choices',()=>{
  const choices=[...bioChoices,...captionChoices,...commentChoices,...photoFilters,...photoEffects,...lightPresets,...photoFinishes,
    ...Object.values(clothes).flat().map(([name])=>name), ...Object.values(shots).flat(),
    ...briefs.flatMap(brief=>[brief.title,brief.description,...brief.criteria.map(([,,label])=>label)]),
    ...[0,75,200,450,900].map(creatorTier),
    'Post','New post','Posted.','Photo preview','Clip preview','Skip this brief','Enter brief','Choose a comment',
    'My items','My outfits','Create outfit','Wear outfit','Post this outfit','Edit outfit','Search items','Save as new',
    'Could not load your outfits. Showing cached looks; refresh to try again.',
    'You are offline. Your draft stays here; reconnect before saving.',
    'A brand tag was removed because its item no longer matches this draft or is no longer owned.',
    'Shoot','Edit','Share','Shoot / Edit / Share','Current look','Fashion pose','Choose a pose','Filter','Adjust','Hold for original','Intensity','Adjustment','Back','Next',...gradeKeys.filter(key=>key!=='intensity'),
    'Save current look','Refresh','Done selecting','Select','Delete selected','Edit name','Duplicate','Full look…','Remove','Category','Owned brand item','Save','Cancel','My look','Everyday','Party','No saved looks yet.'];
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
