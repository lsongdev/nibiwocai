import assert from 'node:assert/strict';
import test from 'node:test';
import {createTiltDetector, screenElevation} from '../tilt.js';
const check=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.001);

test('screen normal is physically consistent across device axes',()=>{
  check(screenElevation(0,0),90);        // screen facing the ceiling
  check(screenElevation(180,0),-90);      // screen facing the floor
  check(screenElevation(0,90),0);
  check(screenElevation(0,-90),0);
  check(screenElevation(90,0),0);
  // The sign does not change merely because the phone was turned 180° in-hand.
  check(screenElevation(27,68),screenElevation(-27,-68));
  assert.equal(screenElevation(null,null),null);
});

test('does not calibrate while flat or accept a quick downwards bump',()=>{
  const d=createTiltDetector();
  for(const t of [0,100,350])assert.equal(d.update(80,t).phase,'calibrating');
  assert.equal(d.update(4,600).phase,'calibrating');
  assert.equal(d.update(5,860).phase,'ready');
  assert.equal(d.update(-34,900).action,null);
  assert.equal(d.update(4,970).action,null);
  assert.equal(d.update(5,1200).action,null);
});

test('one deliberate down gesture counts once, even with brief neutral rebound',()=>{
  const d=createTiltDetector();
  d.update(0,0);
  assert.equal(d.update(0,260).phase,'ready');
  assert.equal(d.update(-32,300).action,null);
  assert.equal(d.update(-34,455).action,'correct');
  for(const [v,t] of [[-38,700],[4,740],[-35,850],[20,990],[-34,1350]])assert.equal(d.update(v,t).action,null);
  d.update(1,1410);
  assert.equal(d.update(1,1699).phase,'return');
  assert.equal(d.update(1,1700).phase,'ready');
  d.update(-32,1790);
  assert.equal(d.update(-33,1945).action,'correct');
});

test('a smaller upward tilt skips once from a naturally tilted grip',()=>{
  const d=createTiltDetector();
  d.update(-10,0);
  d.update(-9,260);
  assert.equal(d.update(2,300).action,null);
  assert.equal(d.update(2,600).action,null);
  assert.equal(d.update(8,650).action,null);
  assert.equal(d.update(8,795).action,'skip');
  assert.equal(d.update(11,1200).action,null);
});

test('a small upward motion skips from level and downward resting grips',()=>{
  for (const grip of [-24, -20, -10, 0, 20]) {
    const d=createTiltDetector();
    d.update(grip,0);
    assert.equal(d.update(grip,260).phase,'ready');
    assert.equal(d.update(grip+16,300).action,null); // brief lift is ignored
    d.update(grip,400);
    d.update(grip+12,500);
    assert.equal(d.update(grip+12,700).action,null); // below the threshold
    assert.equal(d.update(grip+16,750).action,null);
    assert.equal(d.update(grip+16,894).action,null);
    assert.equal(d.update(grip+16,895).action,'skip');
    assert.equal(d.update(grip+16,1400).action,null); // held tilt only counts once
    d.update(grip,1500);
    assert.equal(d.update(grip,1790).phase,'ready');
    assert.equal(d.update(grip-36,1850).action,null);
    assert.equal(d.update(grip-36,2005).action,'correct');
  }
});
