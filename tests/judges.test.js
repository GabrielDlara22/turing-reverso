import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePath, judgePath, judgePrecision, judgeReaction, fitCircle, angularCoverage, judgeCircle,
  judgeRhythm, makeProblem, judgeMath, judgeStillness, verdict,
} from '../src/judges.js';

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ---------- geradores ----------
const robotLine = (a, b, n = 30) => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n, t: i * 8 }));
function humanLine(a, b, n = 40) {
  // trajetória com perfil de velocidade suave (minimum-jerk), curvatura e tremor fisiológico
  const bend = (rand() - 0.5) * 120;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, s = 10 * t ** 3 - 15 * t ** 4 + 6 * t ** 5;
    return { x: a.x + (b.x - a.x) * s + gauss() * 1.2, y: a.y + (b.y - a.y) * s + Math.sin(Math.PI * t) * bend + gauss() * 1.2, t: i * 12 };
  });
}
const circle = (r, n, noise = 0, wobble = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (i / n) * 2 * Math.PI;
  const rr = r * (1 + wobble * Math.sin(3 * a + 1)) + noise * gauss();
  return { x: 300 + rr * Math.cos(a), y: 200 + rr * Math.sin(a) };
});

describe('1 · trajetória', () => {
  test('linha reta perfeita passa; teletransporte também', () => {
    assert.equal(judgePath(robotLine({ x: 0, y: 0 }, { x: 600, y: 140 })).passed, true);
    assert.equal(judgePath([{ x: 0, y: 0, t: 0 }, { x: 500, y: 90, t: 1 }]).passed, true);
  });

  test('100 humanos simulados: nenhum passa', () => {
    for (let k = 0; k < 100; k++) assert.equal(judgePath(humanLine({ x: 40, y: 200 }, { x: 640, y: 120 })).passed, false);
  });

  test('métricas: retidão e desvio', () => {
    const m = analyzePath([{ x: 0, y: 0 }, { x: 50, y: 50 }, { x: 100, y: 0 }]);
    assert.ok(Math.abs(m.maxDeviation - 50) < 1e-9);
    assert.ok(Math.abs(m.straightness - 100 / (2 * Math.hypot(50, 50))) < 1e-9);
  });
});

describe('2 · precisão', () => {
  test('centro exato passa, 0,5 px é o limite, 3 px reprova', () => {
    assert.equal(judgePrecision({ x: 100, y: 100 }, { x: 100, y: 100 }).passed, true);
    assert.equal(judgePrecision({ x: 100.5, y: 100 }, { x: 100, y: 100 }).passed, true);
    assert.equal(judgePrecision({ x: 103, y: 100 }, { x: 100, y: 100 }).passed, false);
  });
});

describe('3 · reação', () => {
  test('robô < 50 ms; humano típico ~250 ms; clicar antes reprova', () => {
    assert.equal(judgeReaction(12).passed, true);
    const h = judgeReaction(250);
    assert.equal(h.passed, false);
    assert.ok(h.humanity > 80);
    assert.equal(judgeReaction(0, { early: true }).passed, false);
  });
});

describe('4 · círculo', () => {
  test('ajuste de Kåsa recupera centro e raio', () => {
    const f = fitCircle(circle(150, 200));
    assert.ok(Math.abs(f.cx - 300) < 1e-6 && Math.abs(f.cy - 200) < 1e-6 && Math.abs(f.r - 150) < 1e-6);
  });

  test('cobertura angular de uma volta completa ≈ 360°', () => {
    assert.ok(Math.abs(angularCoverage(circle(100, 100), 300, 200) - 360) < 1e-6);
  });

  test('círculo perfeito passa; círculo humano (oval + tremor) reprova', () => {
    assert.equal(judgeCircle(circle(150, 240)).passed, true);
    const h = judgeCircle(circle(150, 240, 1.5, 0.04));
    assert.equal(h.passed, false);
    assert.ok(h.metric.perfection > 90 && h.metric.perfection < 99.5);
  });

  test('arredondamento para pixels inteiros (como num mouse real) ainda passa se o traço é perfeito', () => {
    const pts = circle(150, 300).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
    assert.equal(judgeCircle(pts).passed, true);
  });

  test('meio círculo ou rabisco pequeno reprovam com mensagem própria', () => {
    assert.match(judgeCircle(circle(150, 120).slice(0, 60)).detail, /só 18\d°|só 17\d°/);
    assert.match(judgeCircle([{ x: 0, y: 0 }, { x: 1, y: 1 }]).detail, /não parece um círculo/);
  });
});

describe('5 · ritmo', () => {
  test('metrônomo perfeito passa; humano com ±20 ms reprova', () => {
    assert.equal(judgeRhythm([0, 500, 1000, 1500, 2000, 2500, 3000, 3500]).passed, true);
    const human = [0];
    for (let i = 1; i < 8; i++) human.push(human[i - 1] + 500 + gauss() * 20);
    assert.equal(judgeRhythm(human).passed, false);
  });

  test('ritmo constante mas no andamento errado reprova', () => {
    assert.equal(judgeRhythm([0, 600, 1200, 1800, 2400, 3000, 3600, 4200]).passed, false);
  });
});

describe('6 · conta', () => {
  test('problema gerado tem resposta correta', () => {
    const p = makeProblem(rand);
    assert.equal(p.answer, p.a * p.b);
    assert.ok(p.a >= 1000 && p.b >= 100);
  });

  test('certo e rápido passa; certo e lento reprova; errado reprova', () => {
    const p = { a: 4821, b: 377, answer: 4821 * 377 };
    assert.equal(judgeMath(p, '1.817.517', 10).passed, true);
    assert.equal(judgeMath(p, String(p.answer), 8000).passed, false);
    assert.equal(judgeMath(p, '123', 10).passed, false);
  });
});

describe('7 · imobilidade e laudo', () => {
  test('zero movimentos passa', () => {
    assert.equal(judgeStillness(0, 4000).passed, true);
    assert.equal(judgeStillness(3, 4000).passed, false);
  });

  test('laudo final por quantidade de testes aprovados', () => {
    const mk = (n) => Array.from({ length: 7 }, (_, i) => ({ passed: i < n, humanity: i < n ? 0 : 80 }));
    assert.equal(verdict(mk(7)).title, 'ROBÔ CERTIFICADO');
    assert.equal(verdict(mk(6)).title, 'CIBORGUE');
    assert.equal(verdict(mk(3)).title, 'HUMANO COM POTENCIAL');
    assert.equal(verdict(mk(1)).title, 'HUMANO DEMAIS');
    assert.equal(verdict(mk(0)).humanity, 80);
  });
});
