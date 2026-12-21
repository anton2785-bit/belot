import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sound, soundOn, toggleSound } from '../js/sound.js';

test('sound is a safe no-op without Web Audio; toggle flips state', () => {
  assert.doesNotThrow(() => sound('deal'));
  assert.doesNotThrow(() => sound('nope'));
  const was = soundOn();
  assert.equal(toggleSound(), !was);
  assert.equal(soundOn(), !was);
  toggleSound();
  assert.equal(soundOn(), was);
});
