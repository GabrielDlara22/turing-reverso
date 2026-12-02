// Os "juízes": funções puras que medem o quão humano (imperfeito) foi um gesto.
// Cada uma devolve { passed, humanity (0–100), metric, detail }.
// humanity = quanto de "humano" foi detectado. Robôs perfeitos ficam perto de 0.

const clamp = (v, a = 0, b = 100) => Math.min(b, Math.max(a, v));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const fmt = (n, d = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------- 1. Arrastar em linha reta ----------

/**
 * Analisa uma trajetória [{x, y, t}].
 * Humanos: curvas, micro-tremores (~1–3 px), aceleração em "sino" (lei de Fitts).
 * Robôs: linha reta perfeita, ou teletransporte.
 */
export function analyzePath(points) {
  if (points.length < 2) return { straightness: 1, maxDeviation: 0, jitter: 0, length: 0, direct: 0 };
  const a = points[0], b = points[points.length - 1];
  const direct = Math.hypot(b.x - a.x, b.y - a.y);
  let length = 0, maxDeviation = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  for (const p of points) {
    const d = direct > 0 ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / direct : 0;
    maxDeviation = Math.max(maxDeviation, d);
  }
  // tremor: mudança brusca de direção entre segmentos consecutivos (segunda diferença)
  let jitter = 0, n = 0;
  for (let i = 2; i < points.length; i++) {
    const dx1 = points[i - 1].x - points[i - 2].x, dy1 = points[i - 1].y - points[i - 2].y;
    const dx2 = points[i].x - points[i - 1].x, dy2 = points[i].y - points[i - 1].y;
    jitter += Math.hypot(dx2 - dx1, dy2 - dy1);
    n++;
  }
  return { straightness: length > 0 ? direct / length : 1, maxDeviation, jitter: n ? jitter / n : 0, length, direct };
}

export function judgePath(points) {
  const p = analyzePath(points);
  if (points.length <= 2 || p.length === 0) {
    return { passed: true, humanity: 0, metric: p, detail: 'Teletransporte detectado. Nenhum humano faz isso. Aprovado.' };
  }
  const passed = p.maxDeviation <= 1.5 && p.straightness >= 0.999;
  const humanity = clamp(((1 - p.straightness) * 2000) + p.maxDeviation * 2);
  return {
    passed,
    humanity,
    metric: p,
    detail: passed
      ? `Desvio máximo de ${fmt(p.maxDeviation)} px. Linha reta de fábrica.`
      : `Sua trajetória desviou até ${fmt(p.maxDeviation, 0)} px da linha reta e foi ${fmt((1 / p.straightness - 1) * 100)}% mais longa que o necessário. Robôs andam em linha reta.`,
  };
}

// ---------- 2. Clique no centro exato ----------

export function judgePrecision(click, center, tolerance = 0.5) {
  const dist = Math.hypot(click.x - center.x, click.y - center.y);
  const passed = dist <= tolerance;
  return {
    passed,
    humanity: clamp(dist * 8),
    metric: { dist },
    detail: passed
      ? `Erro de ${fmt(dist, 2)} px. Precisão subpixel.`
      : `Você errou o centro por ${fmt(dist, 1)} px. Um robô erra por 0.`,
  };
}

// ---------- 3. Tempo de reação ----------

export function judgeReaction(ms, { early = false, limit = 50 } = {}) {
  if (early) return { passed: false, humanity: 100, metric: { ms: null }, detail: 'Você clicou antes do sinal. Ansiedade é um traço muito humano.' };
  const passed = ms <= limit;
  return {
    passed,
    humanity: clamp((ms - 20) / 2.5),
    metric: { ms },
    detail: passed
      ? `${fmt(ms, 0)} ms. Mais rápido que um neurônio consegue disparar.`
      : `${fmt(ms, 0)} ms. A média humana é ~250 ms: o sinal precisa ir do olho ao cérebro e do cérebro ao dedo. Robôs: < ${limit} ms.`,
  };
}

// ---------- 4. Círculo perfeito ----------

/** Ajuste de círculo por mínimos quadrados (método de Kåsa). */
export function fitCircle(points) {
  const n = points.length;
  const mx = mean(points.map((p) => p.x)), my = mean(points.map((p) => p.y));
  let Suu = 0, Svv = 0, Suv = 0, Suuu = 0, Svvv = 0, Suvv = 0, Svuu = 0;
  for (const p of points) {
    const u = p.x - mx, v = p.y - my;
    Suu += u * u; Svv += v * v; Suv += u * v;
    Suuu += u * u * u; Svvv += v * v * v; Suvv += u * v * v; Svuu += v * u * u;
  }
  const det = Suu * Svv - Suv * Suv;
  if (Math.abs(det) < 1e-9) return null;
  const rhs1 = 0.5 * (Suuu + Suvv), rhs2 = 0.5 * (Svvv + Svuu);
  const uc = (rhs1 * Svv - rhs2 * Suv) / det;
  const vc = (Suu * rhs2 - Suv * rhs1) / det;
  const cx = uc + mx, cy = vc + my;
  const radii = points.map((p) => Math.hypot(p.x - cx, p.y - cy));
  return { cx, cy, r: mean(radii), radii, n };
}

/** Quanto do círculo foi percorrido (em graus), somando variações de ângulo. */
export function angularCoverage(points, cx, cy) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    let d = Math.atan2(points[i].y - cy, points[i].x - cx) - Math.atan2(points[i - 1].y - cy, points[i - 1].x - cx);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    total += d;
  }
  return Math.abs((total * 180) / Math.PI);
}

export function judgeCircle(points, { target = 99.5 } = {}) {
  const fit = points.length >= 12 ? fitCircle(points) : null;
  if (!fit || fit.r < 30) {
    return { passed: false, humanity: 100, metric: { perfection: 0 }, detail: 'Isso não parece um círculo. Nem de longe. Muito humano.' };
  }
  const coverage = angularCoverage(points, fit.cx, fit.cy);
  const perfection = clamp(100 * (1 - std(fit.radii) / fit.r));
  if (coverage < 330) {
    return { passed: false, humanity: 100, metric: { perfection, coverage }, detail: `Você desenhou só ${fmt(coverage, 0)}° de um círculo. Robôs terminam o que começam.` };
  }
  const passed = perfection >= target;
  return {
    passed,
    humanity: clamp((100 - perfection) * 14),
    metric: { perfection, coverage, r: fit.r, cx: fit.cx, cy: fit.cy },
    detail: passed
      ? `Círculo ${fmt(perfection, 2)}% perfeito. Compasso humano não chega nisso.`
      : `Seu círculo é ${fmt(perfection, 1)}% perfeito. Bonito… para um humano. Robôs: ≥ ${fmt(target)}%.`,
  };
}

// ---------- 5. Ritmo de metrônomo ----------

export function judgeRhythm(times, { beat = 500, maxStd = 3, maxOffset = 6 } = {}) {
  if (times.length < 2) return { passed: false, humanity: 100, metric: {}, detail: 'Você precisa tocar no ritmo.' };
  const intervals = times.slice(1).map((t, i) => t - times[i]);
  const s = std(intervals), m = mean(intervals);
  const passed = s <= maxStd && Math.abs(m - beat) <= maxOffset;
  return {
    passed,
    humanity: clamp(s * 3 + Math.abs(m - beat) / 2),
    metric: { intervals, std: s, mean: m },
    detail: passed
      ? `Variação de ${fmt(s, 1)} ms. Um metrônomo teria inveja.`
      : `Seus intervalos variaram ±${fmt(s, 0)} ms (média ${fmt(m, 0)} ms). Bateristas profissionais ficam em ~10 ms. Robôs: ±${maxStd} ms.`,
  };
}

// ---------- 6. Conta de cabeça ----------

export function makeProblem(rand = Math.random) {
  const a = 1000 + Math.floor(rand() * 9000), b = 100 + Math.floor(rand() * 900);
  return { a, b, answer: a * b, text: `${a.toLocaleString('pt-BR')} × ${b.toLocaleString('pt-BR')}` };
}

export function judgeMath(problem, input, ms, { limit = 3000 } = {}) {
  const value = Number(String(input).replace(/[.\s]/g, '').replace(',', '.'));
  const correct = value === problem.answer;
  const passed = correct && ms <= limit;
  return {
    passed,
    humanity: correct ? clamp((ms - 500) / 60) : 100,
    metric: { ms, correct },
    detail: !correct
      ? `A resposta era ${problem.answer.toLocaleString('pt-BR')}. Calculadoras não erram.`
      : passed
        ? `Correto em ${fmt(ms / 1000, 2)} s. Processador detectado.`
        : `Correto, mas levou ${fmt(ms / 1000, 1)} s. Um processador faz isso em nanossegundos.`,
  };
}

// ---------- 7. Imobilidade ----------

export function judgeStillness(moves, durationMs) {
  const passed = moves === 0;
  return {
    passed,
    humanity: clamp(moves * 4),
    metric: { moves, durationMs },
    detail: passed
      ? `Zero movimentos em ${fmt(durationMs / 1000, 0)} s. Ou você é um robô… ou soltou o mouse. Esperto.`
      : `Detectamos ${moves} micro-movimento${moves > 1 ? 's' : ''}. Sua mão treme ~8 a 12 vezes por segundo (tremor fisiológico). Faz parte de ser humano.`,
  };
}

// ---------- Laudo final ----------

export function verdict(results) {
  const passed = results.filter((r) => r.passed).length;
  const humanity = Math.round(mean(results.map((r) => r.humanity)));
  const total = results.length;
  let title, text, emoji;
  if (passed === total) { emoji = '🤖'; title = 'ROBÔ CERTIFICADO'; text = 'Nenhum traço de humanidade encontrado. Bem-vindo à família, unidade.'; }
  else if (passed >= total - 2) { emoji = '🦾'; title = 'CIBORGUE'; text = 'Quase máquina. Algum resquício de carne e osso ainda te denuncia.'; }
  else if (passed >= 2) { emoji = '🧑‍🔧'; title = 'HUMANO COM POTENCIAL'; text = 'Você enganou alguns sensores. Continue treinando… ou escreva um bot.'; }
  else { emoji = '🧑'; title = 'HUMANO DEMAIS'; text = 'Tremores, hesitação, imperfeição. Você é irremediavelmente humano. Acesso negado.'; }
  return { passed, total, humanity, title, text, emoji };
}
