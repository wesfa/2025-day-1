import test from 'node:test';
import assert from 'node:assert/strict';
import { barForExercise, platesFor, loadSide, dbSet } from '../js/plates.js';

test('the calculator opens on the bar each exercise uses', () => {
  assert.equal(barForExercise('bench', 'Bench Press', 'barbell'), '45');
  assert.equal(barForExercise('trap-dl', 'Trap Bar Deadlift', 'barbell'), '55');
  assert.equal(barForExercise('trap-shrug', 'Trap Bar Shrug', 'barbell'), '55');
  assert.equal(barForExercise('ez-curl', 'EZ Bar Curl', 'barbell'), '25');
  assert.equal(barForExercise('skull', 'Skull Crusher', 'barbell'), '25');
  assert.equal(barForExercise('db-curl', 'Dumbbell Curl', 'dumbbell'), 'db');
  // a hex or EZ bar you picked before is remembered
  assert.equal(barForExercise('trap-dl', 'Trap Bar Deadlift', 'barbell', { barPick: { hex: '60' } }), '60');
  // "trapezius" moves aren't hex-bar moves
  assert.equal(barForExercise('bb-shrug', 'Barbell Shrug', 'barbell'), '45');
});

test('plate math still loads the bar exactly', () => {
  assert.deepEqual(platesFor(245, 45).plates, [45, 45, 10]);
  assert.deepEqual(platesFor(145, 55).plates, [45]);
  assert.deepEqual(loadSide(3, dbSet({}).plates).plates, [1.5, 1.5]);
});
