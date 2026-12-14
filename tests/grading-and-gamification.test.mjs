import test from 'node:test';
import assert from 'node:assert/strict';

// Pengujian unit langsung pada aturan bisnis inti KelasKita (Level, Nilai Minimal 85, Quiz Scoring)
const MIN_PASS_SCORE = 85;
const LEVELS = [
  { level: 1, title: 'Pemula Semangat', minExp: 0 },
  { level: 2, title: 'Penjelajah Ilmu', minExp: 100 },
  { level: 3, title: 'Bintang Kelas', minExp: 200 },
  { level: 4, title: 'Ahli Strategi', minExp: 350 },
  { level: 5, title: 'Master KelasKita', minExp: 550 },
];

function computeLevel(exp) {
  let lvl = LEVELS[0];
  for (const item of LEVELS) {
    if (exp >= item.minExp) lvl = item;
  }
  return lvl;
}

function gradeMcq(answer, correct) {
  const score = answer === correct ? 100 : 40;
  return { score, passed: score >= MIN_PASS_SCORE };
}

function computeQuizRank(accuracy) {
  if (accuracy >= 90) return 'S';
  if (accuracy >= 75) return 'A';
  if (accuracy >= 50) return 'B';
  return 'C';
}

test('Level calculation matches KelasKita 5-tier progression', () => {
  assert.equal(computeLevel(0).level, 1);
  assert.equal(computeLevel(99).level, 1);
  assert.equal(computeLevel(100).level, 2);
  assert.equal(computeLevel(200).level, 3);
  assert.equal(computeLevel(350).level, 4);
  assert.equal(computeLevel(550).level, 5);
  assert.equal(computeLevel(1200).title, 'Master KelasKita');
});

test('Tugas Bertahap enforces MIN_PASS_SCORE = 85', () => {
  const pass = gradeMcq('5', '5');
  assert.equal(pass.score, 100);
  assert.equal(pass.passed, true);

  const fail = gradeMcq('3', '5');
  assert.equal(fail.score, 40);
  assert.equal(fail.passed, false);
});

test('Quiz Game rank mapping returns S, A, B, C accurately', () => {
  assert.equal(computeQuizRank(100), 'S');
  assert.equal(computeQuizRank(90), 'S');
  assert.equal(computeQuizRank(80), 'A');
  assert.equal(computeQuizRank(75), 'A');
  assert.equal(computeQuizRank(60), 'B');
  assert.equal(computeQuizRank(40), 'C');
});
