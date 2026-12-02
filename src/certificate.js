// Desenha o laudo/certificado compartilhável (1080×1350, formato de post).

function wrap(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lineH; } else line = test;
  }
  ctx.fillText(line, x, y);
  return y;
}

export function drawCertificate(canvas, { verdict, results, synthetic }) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const sans = (w, s) => `${w} ${s}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const mono = (w, s) => `${w} ${s}px ui-monospace, "SF Mono", Menlo, monospace`;
  const robot = verdict.passed === verdict.total;

  // papel
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0f172a0d';
  for (let x = 0; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  // cabeçalho
  ctx.fillStyle = '#1d4ed8';
  ctx.font = mono(700, 26);
  ctx.textAlign = 'center';
  ctx.fillText('TURING REVERSO · LAUDO OFICIAL', W / 2, 120);
  ctx.fillStyle = '#64748b';
  ctx.font = mono(400, 20);
  const id = Math.random().toString(36).slice(2, 8).toUpperCase();
  ctx.fillText(`Nº ${id} · ${new Date().toLocaleDateString('pt-BR')}`, W / 2, 156);

  ctx.font = sans(400, 150);
  ctx.fillText(verdict.emoji, W / 2, 310);
  ctx.fillStyle = '#0f172a';
  ctx.font = sans(900, 78);
  ctx.fillText(verdict.title, W / 2, 410);
  ctx.fillStyle = '#475569';
  ctx.font = sans(400, 30);
  wrap(ctx, verdict.text, W / 2, 462, W - 240, 40);

  // índice
  ctx.fillStyle = '#0f172a';
  ctx.font = sans(600, 28);
  ctx.fillText('Índice de humanidade', W / 2, 570);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = mono(800, 110);
  ctx.fillText(`${verdict.humanity}%`, W / 2, 672);

  // itens
  ctx.textAlign = 'left';
  results.forEach((r, i) => {
    const y = 740 + i * 54;
    ctx.fillStyle = r.passed ? '#16a34a' : '#dc2626';
    ctx.font = sans(700, 32);
    ctx.fillText(r.passed ? '✓' : '✗', 150, y);
    ctx.fillStyle = '#0f172a';
    ctx.font = sans(600, 30);
    ctx.fillText(r.name, 200, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748b';
    ctx.font = mono(500, 26);
    ctx.fillText(`${Math.round(r.humanity)}% humano`, W - 150, y);
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(150, y + 20); ctx.lineTo(W - 150, y + 20); ctx.stroke();
  });

  // carimbo
  ctx.save();
  ctx.translate(W - 235, H - 168);
  ctx.rotate(-0.22);
  ctx.strokeStyle = robot ? '#16a34a' : '#dc2626';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 104, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 89, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = mono(800, 28);
  ctx.fillText(robot ? 'APROVADO' : 'REPROVADO', 0, -6);
  ctx.font = mono(600, 17);
  ctx.fillText(robot ? 'ACESSO DE MÁQUINA' : 'HUMANO DETECTADO', 0, 26);
  ctx.restore();

  // rodapé
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = sans(400, 22);
  ctx.fillText('Assinado: Unidade de Verificação TR-7', 110, H - 150);
  if (synthetic) {
    ctx.fillStyle = '#a16207';
    ctx.font = mono(700, 20);
    ctx.fillText('⚙ eventos sintéticos detectados: bot autêntico', 110, H - 116);
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = mono(400, 20);
  ctx.fillText('prove que você é um robô → turing reverso', 110, H - 86);
}
