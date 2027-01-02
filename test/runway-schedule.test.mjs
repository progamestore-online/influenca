import assert from 'node:assert/strict';
import {test} from 'node:test';
import {currentRunwayEvent, runwayEvents, scoreRunwayEntry} from '../public/briefs.js';
import {clothes, shots, motions} from '../public/studio.js';
import {lightPresets} from '../public/safe-content.js';

test('runway events rotate by UTC day and have valid, scoreable criteria', () => {
  const day = 86400000;
  const events = Array.from({length:5}, (_,i) => currentRunwayEvent(i*day));
  assert.equal(new Set(events.map(event => event.templateId)).size, 5);
  assert.equal(currentRunwayEvent(5*day).templateId, events[0].templateId);
  assert.notEqual(currentRunwayEvent(5*day).id, events[0].id);
  assert.equal(currentRunwayEvent(day-1).closes, day);
  for (const event of runwayEvents) {
    assert.ok(motions.includes(event.motion));
    const entry = {look:{},shot:{},style:{}};
    for (const [key,value] of event.criteria) {
      if (key === 'light') { assert.ok(lightPresets.includes(value)); entry.style[key]=value; }
      else if (key in shots) { assert.ok(shots[key][value]); entry.shot[key]=value; }
      else { assert.ok(clothes[key][value]); entry.look[key]=value; }
    }
    assert.equal(scoreRunwayEntry(entry,event),100);
    assert.equal(scoreRunwayEntry({},event),0);
  }
});
