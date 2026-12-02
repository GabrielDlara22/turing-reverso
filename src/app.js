import {
  judgePath, judgePrecision, judgeReaction, judgeCircle, judgeRhythm, judgeMath, judgeStillness,
  makeProblem, fitCircle, verdict,
} from './judges.js';
import { drawCertificate } from './certificate.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const fmt = (n, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- Detector de bots (o easter egg) ----------
let synthetic = false;
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'click', 'input']) {
  document.addEventListener(type, (e) => { if (!e.isTrusted) synthetic = true; }, true);
}

// ---------- Narrador ----------
const bot = $('#bot');
function say(title, text, mood = '') {
  $('#title').textContent = title;
  $('#instruction').innerHTML = text;
  bot.className = `bot talk ${mood}`;
  clearTimeout(say.t);
  say.t = setTimeout(() => bot.classList.remove('talk'), 1400);
}

const PASS_LINES = ['Bip. Aprovado.', 'Comportamento de máquina confirmado.', 'Nenhum traço de carne detectado.', 'Isso foi… robótico. Gostei.'];
const FAIL_LINES = ['Humano detectado.', 'Ih. Isso foi muito humano.', 'Bzzzt. Imperfeição detectada.', 'Seus neurônios te entregaram.'];

// ---------- Utilidades de stage ----------
function clearStage() {
  stage.innerHTML = '';
  stage.onpointerdown = stage.onpointermove = stage.onpointerup = null;
}
function local(e) {
  const r = stage.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp };
}
function capture(el, e) { try { el.setPointerCapture(e.pointerId); } catch { /* eventos sintéticos */ } }
function rand(a, b) { return a + Math.random() * (b - a); }

// ---------- Os 7 desafios ----------
const CHALLENGES = [
  {
    id: 'drag', name: 'Linha reta',
    title: 'Teste 1 · Arraste o robô até a caixa',
    text: 'Leve o <b>🤖</b> até a caixa tracejada. Simples, certo? Estou observando <b>cada pixel</b> do caminho.',
    mount(done) {
      const W = stage.clientWidth, H = stage.clientHeight;
      const trail = document.createElement('canvas');
      trail.className = 'trail';
      trail.width = W; trail.height = H;
      const token = Object.assign(document.createElement('div'), { className: 'token', textContent: '🤖' });
      const zone = Object.assign(document.createElement('div'), { className: 'dropzone', textContent: 'SOLTE\nAQUI' });
      const sx = 40, sy = rand(40, H - 104), zx = W - 136, zy = rand(30, H - 126);
      Object.assign(token.style, { left: `${sx}px`, top: `${sy}px` });
      Object.assign(zone.style, { left: `${zx}px`, top: `${zy}px` });
      stage.append(trail, zone, token);
      const g = trail.getContext('2d');
      let points = [], grab = null;

      token.addEventListener('pointerdown', (e) => {
        capture(token, e);
        const p = local(e);
        grab = { dx: p.x - token.offsetLeft, dy: p.y - token.offsetTop };
        points = [p];
        g.clearRect(0, 0, W, H);
      });
      token.addEventListener('pointermove', (e) => {
        if (!grab) return;
        const evs = e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e];
        for (const ev of evs) points.push(local(ev));
        const p = points[points.length - 1];
        token.style.left = `${p.x - grab.dx}px`;
        token.style.top = `${p.y - grab.dy}px`;
        const tr = token.getBoundingClientRect(), zr = zone.getBoundingClientRect();
        zone.classList.toggle('hot', tr.left + tr.width / 2 > zr.left && tr.left + tr.width / 2 < zr.right && tr.top + tr.height / 2 > zr.top && tr.top + tr.height / 2 < zr.bottom);
        g.strokeStyle = '#3b82f6aa'; g.lineWidth = 2; g.beginPath();
        points.slice(-evs.length - 1).forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
        g.stroke();
      });
      token.addEventListener('pointerup', (e) => {
        if (!grab) return;
        points.push(local(e));
        grab = null;
        if (!zone.classList.contains('hot')) {
          say(this.title, 'Você precisa <b>soltar dentro da caixa</b>. Tente de novo.', 'sad');
          Object.assign(token.style, { left: `${sx}px`, top: `${sy}px` });
          g.clearRect(0, 0, W, H);
          return;
        }
        // linha ideal, para comparar
        const a = points[0], b = points[points.length - 1];
        g.setLineDash([6, 6]); g.strokeStyle = '#16a34a'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        done(judgePath(points));
      });
    },
  },
  {
    id: 'precision', name: 'Centro exato',
    title: 'Teste 2 · Clique no centro exato',
    text: 'Um clique. <b>No centro exato</b> do alvo. Tolerância: meio pixel. Respire fundo (ah, é, robôs não respiram).',
    mount(done) {
      const R = 46;
      const sr = stage.getBoundingClientRect();
      // posiciona para o centro cair num pixel inteiro da tela (alcançável)
      const cxClient = Math.round(sr.left + rand(80, sr.width - 80));
      const cyClient = Math.round(sr.top + rand(80, sr.height - 80));
      const t = document.createElement('div');
      t.className = 'target';
      Object.assign(t.style, { left: `${cxClient - sr.left - R}px`, top: `${cyClient - sr.top - R}px`, width: `${2 * R}px`, height: `${2 * R}px` });
      [[92, '#dc2626'], [70, '#fff'], [48, '#dc2626'], [26, '#fff'], [6, '#0f172a']].forEach(([d, c]) => {
        const i = document.createElement('i');
        Object.assign(i.style, { width: `${d}px`, height: `${d}px`, background: c });
        t.append(i);
      });
      stage.append(t);
      t.addEventListener('pointerdown', (e) => {
        const r = t.getBoundingClientRect();
        const center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        const res = judgePrecision({ x: e.clientX, y: e.clientY }, center);
        const mark = document.createElement('div');
        Object.assign(mark.style, { position: 'absolute', left: `${e.clientX - sr.left - 4}px`, top: `${e.clientY - sr.top - 4}px`, width: '8px', height: '8px', borderRadius: '50%', background: '#1d4ed8', outline: '2px solid #fff', pointerEvents: 'none' });
        stage.append(mark);
        done(res);
      }, { once: true });
    },
  },
  {
    id: 'reaction', name: 'Reflexo',
    title: 'Teste 3 · Tempo de reação',
    text: 'Quando a tela ficar <b>verde</b>, clique. Robôs reagem em menos de 50 ms. Clicar antes é trapaça.',
    mount(done) {
      const box = document.createElement('div');
      box.className = 'reaction idle';
      box.innerHTML = 'Clique para começar';
      stage.append(box);
      let phase = 'idle', goAt = 0, timer;
      box.addEventListener('pointerdown', (e) => {
        if (phase === 'idle') {
          phase = 'wait';
          box.className = 'reaction wait';
          box.innerHTML = 'Espere o verde…<small>não clique ainda</small>';
          timer = setTimeout(() => {
            phase = 'go';
            box.className = 'reaction go';
            box.innerHTML = 'AGORA!';
            requestAnimationFrame(() => { goAt = performance.now(); });
          }, rand(1500, 4000));
        } else if (phase === 'wait') {
          clearTimeout(timer);
          phase = 'done';
          box.className = 'reaction idle';
          box.innerHTML = 'Cedo demais!';
          done(judgeReaction(0, { early: true }));
        } else if (phase === 'go') {
          phase = 'done';
          const ms = Math.max(0, e.timeStamp - (goAt || e.timeStamp));
          box.className = 'reaction idle';
          box.innerHTML = `${fmt(ms)} ms`;
          done(judgeReaction(ms));
        }
      });
    },
  },
  {
    id: 'circle', name: 'Círculo perfeito',
    title: 'Teste 4 · Desenhe um círculo perfeito',
    text: 'Desenhe um círculo grande em volta do ponto, num traço só. Robôs desenham com <b>99,5%</b> de perfeição. E você?',
    mount(done) {
      const c = document.createElement('canvas');
      c.className = 'draw';
      const dot = Object.assign(document.createElement('div'), { className: 'hint-center' });
      stage.append(c, dot);
      const dpr = Math.min(2, devicePixelRatio || 1);
      c.width = stage.clientWidth * dpr; c.height = stage.clientHeight * dpr;
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      let pts = null;
      const rect = () => c.getBoundingClientRect();
      const pos = (e) => { const r = rect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      c.addEventListener('pointerdown', (e) => {
        capture(c, e);
        pts = [pos(e)];
        g.clearRect(0, 0, c.width, c.height);
        g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0f172a';
      });
      c.addEventListener('pointermove', (e) => {
        if (!pts) return;
        const evs = e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e];
        for (const ev of evs) {
          const p = pos(ev), q = pts[pts.length - 1];
          pts.push(p);
          g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke();
        }
      });
      c.addEventListener('pointerup', (e) => {
        if (!pts) return;
        pts.push(pos(e));
        const res = judgeCircle(pts);
        const fit = fitCircle(pts);
        if (fit && fit.r > 10) {
          // redesenha colorindo o erro de cada trecho e mostra o círculo ideal
          g.clearRect(0, 0, c.width, c.height);
          g.setLineDash([8, 8]); g.strokeStyle = '#16a34a'; g.lineWidth = 2;
          g.beginPath(); g.arc(fit.cx, fit.cy, fit.r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
          g.lineWidth = 5;
          for (let i = 1; i < pts.length; i++) {
            const err = Math.abs(Math.hypot(pts[i].x - fit.cx, pts[i].y - fit.cy) - fit.r);
            g.strokeStyle = `hsl(${Math.max(0, 140 - err * 12)}, 80%, 45%)`;
            g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.stroke();
          }
          g.fillStyle = '#0f172a';
          g.font = '700 28px ui-monospace, monospace';
          g.textAlign = 'center';
          g.fillText(`${fmt(res.metric.perfection ?? 0, 1)}%`, fit.cx, fit.cy + 10);
        }
        pts = null;
        done(res);
      });
    },
  },
  {
    id: 'rhythm', name: 'Metrônomo',
    title: 'Teste 5 · Ritmo de metrônomo',
    text: 'Observe o ritmo das luzes e depois toque <b>8 vezes</b> no mesmo compasso (ou use a tecla <b>Espaço</b>). Precisão exigida: ±3 ms.',
    mount(done) {
      const wrap = document.createElement('div');
      wrap.className = 'rhythm';
      wrap.innerHTML = `<div class="beats">${'<i></i>'.repeat(8)}</div>
        <button class="pad" disabled>TOC</button>
        <div class="rhythm-status">Observe o compasso…</div>
        <div class="intervals"></div>`;
      stage.append(wrap);
      const beats = wrap.querySelectorAll('.beats i');
      const pad = wrap.querySelector('.pad');
      const status = wrap.querySelector('.rhythm-status');
      const times = [];
      let ac;
      const tick = () => {
        try {
          ac ??= new AudioContext();
          const o = ac.createOscillator(), gn = ac.createGain();
          o.frequency.value = 1200; gn.gain.setValueAtTime(0.15, ac.currentTime); gn.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.05);
          o.connect(gn).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.06);
        } catch { /* sem áudio */ }
      };
      // demonstração: 4 batidas a 500 ms
      let k = 0;
      const demo = setInterval(() => {
        beats.forEach((b) => b.classList.remove('flash'));
        if (k < 4) { beats[k].classList.add('flash'); tick(); k++; return; }
        clearInterval(demo);
        beats.forEach((b) => b.classList.remove('flash'));
        pad.disabled = false;
        status.textContent = 'Sua vez: 8 toques no mesmo ritmo';
      }, 500);

      const hit = (t) => {
        if (pad.disabled || times.length >= 8) return;
        times.push(t);
        beats[times.length - 1].classList.add('tap');
        pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 80);
        if (times.length === 8) {
          pad.disabled = true;
          document.removeEventListener('keydown', onKey);
          const res = judgeRhythm(times);
          const bars = wrap.querySelector('.intervals');
          res.metric.intervals?.forEach((ms) => {
            const i = document.createElement('i');
            i.style.height = `${Math.min(70, (ms / 700) * 70)}px`;
            i.dataset.ms = Math.round(ms);
            i.style.background = Math.abs(ms - 500) <= 3 ? '#16a34a' : Math.abs(ms - 500) <= 25 ? '#f59e0b' : '#dc2626';
            bars.append(i);
          });
          status.textContent = `alvo: 500 ms · variação: ±${fmt(res.metric.std ?? 0, 1)} ms`;
          done(res);
        }
      };
      const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); hit(e.timeStamp); } };
      pad.addEventListener('pointerdown', (e) => hit(e.timeStamp));
      document.addEventListener('keydown', onKey);
      this.cleanup = () => { clearInterval(demo); document.removeEventListener('keydown', onKey); };
    },
  },
  {
    id: 'math', name: 'Processador',
    title: 'Teste 6 · Conta de cabeça',
    text: 'Calcule e digite o resultado em até <b>3 segundos</b>. Calculadora? Isso seria muito… humano de sua parte.',
    mount(done) {
      const wrap = document.createElement('div');
      wrap.className = 'math';
      wrap.innerHTML = '<button class="btn start-btn">Mostrar a conta</button>';
      stage.append(wrap);
      wrap.querySelector('button').addEventListener('click', () => {
        const prob = makeProblem();
        wrap.innerHTML = `<div class="problem">${prob.text} = ?</div>
          <input inputmode="numeric" autocomplete="off" placeholder="resultado" aria-label="Resultado" />
          <div class="clock">0,00 s</div>`;
        const input = wrap.querySelector('input');
        const clock = wrap.querySelector('.clock');
        const start = performance.now(); // começa ao mostrar a conta (não no próximo quadro)
        let raf;
        requestAnimationFrame(() => {
          const loop = () => {
            const s = (performance.now() - start) / 1000;
            clock.textContent = `${fmt(s, 2)} s`;
            clock.classList.toggle('late', s > 3);
            raf = requestAnimationFrame(loop);
          };
          loop();
        });
        input.focus();
        const submit = () => {
          cancelAnimationFrame(raf);
          input.disabled = true;
          done(judgeMath(prob, input.value, performance.now() - start));
        };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
        input.addEventListener('input', () => {
          if (input.value.replace(/\D/g, '') === String(prob.answer)) submit();
        });
        this.cleanup = () => cancelAnimationFrame(raf);
      });
    },
  },
  {
    id: 'still', name: 'Imobilidade',
    title: 'Teste 7 · Fique imóvel',
    text: 'Coloque o cursor dentro da área e <b>não se mexa</b> por 4 segundos. Nem um pixel. Robôs ficam parados sem esforço.',
    mount(done) {
      const zone = document.createElement('div');
      zone.className = 'still-zone';
      zone.innerHTML = 'Leve o cursor até aqui';
      stage.append(zone);
      const DURATION = 4000, GRACE = 500;
      let armedAt = 0, moves = 0, timer, finished = false;
      const arm = (t) => {
        armedAt = t; moves = 0;
        zone.className = 'still-zone armed';
        const tickLoop = () => {
          if (finished || !armedAt) return;
          const left = Math.max(0, DURATION - (performance.now() - armedAt));
          zone.innerHTML = `<div>Não se mexa…<b>${fmt(left / 1000, 1)}</b>${moves ? `${moves} movimento${moves > 1 ? 's' : ''}` : 'nenhum movimento'}</div>`;
          if (left <= 0) {
            finished = true;
            done(judgeStillness(moves, DURATION));
            return;
          }
          timer = requestAnimationFrame(tickLoop);
        };
        tickLoop();
      };
      zone.addEventListener('pointerenter', (e) => { if (!finished) arm(performance.now()); });
      zone.addEventListener('pointerdown', (e) => { if (!finished && !armedAt) arm(performance.now()); });
      zone.addEventListener('pointermove', (e) => {
        if (finished) return;
        if (!armedAt) { arm(performance.now()); return; }
        if (performance.now() - armedAt < GRACE) return; // tempo para assentar a mão
        moves++;
        zone.classList.add('moved');
        setTimeout(() => zone.classList.remove('moved'), 150);
      });
      zone.addEventListener('pointerleave', () => {
        if (finished) return;
        armedAt = 0;
        cancelAnimationFrame(timer);
        zone.className = 'still-zone';
        zone.innerHTML = 'Volte para dentro da área';
      });
      this.cleanup = () => cancelAnimationFrame(timer);
    },
  },
];

// ---------- Fluxo ----------
let index = 0;
let results = [];

function renderProgress() {
  $('#progress').innerHTML = CHALLENGES.map((c, i) => {
    const r = results[i];
    return `<i class="${r ? (r.passed ? 'pass' : 'fail') : i === index ? 'now' : ''}"></i>`;
  }).join('');
  $('#counter').textContent = `${Math.min(index + 1, CHALLENGES.length)} / ${CHALLENGES.length}`;
}

function startChallenge(i) {
  CHALLENGES[index]?.cleanup?.();
  index = i;
  const ch = CHALLENGES[i];
  clearStage();
  $('#verdict').hidden = true;
  say(ch.title, ch.text);
  renderProgress();
  ch.mount((res) => showVerdict(ch, res));
}

function showVerdict(ch, res) {
  results[index] = { ...res, id: ch.id, name: ch.name };
  renderProgress();
  const v = $('#verdict');
  v.hidden = false;
  const stamp = $('#stamp');
  stamp.className = `stamp ${res.passed ? 'pass' : 'fail'}`;
  stamp.textContent = res.passed ? 'MÁQUINA' : 'HUMANO';
  $('#verdict-title').textContent = res.passed ? pick(PASS_LINES) : pick(FAIL_LINES);
  $('#verdict-detail').textContent = res.detail;
  $('#meter').style.width = '0';
  requestAnimationFrame(() => { $('#meter').style.width = `${res.humanity}%`; });
  $('#meter-value').textContent = `${Math.round(res.humanity)}%`;
  $('#next').textContent = index === CHALLENGES.length - 1 ? 'Ver laudo final →' : 'Próximo teste →';
  bot.className = `bot ${res.passed ? 'happy' : 'sad'}`;
  v.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

$('#retry').addEventListener('click', () => { results[index] = undefined; startChallenge(index); });
$('#next').addEventListener('click', () => {
  if (index < CHALLENGES.length - 1) startChallenge(index + 1);
  else showReport();
});

function showReport() {
  CHALLENGES[index]?.cleanup?.();
  $('#test').hidden = true;
  $('#report').hidden = false;
  const v = verdict(results);
  $('#final-emoji').textContent = v.emoji;
  $('#final-title').textContent = v.title;
  $('#final-text').textContent = v.text;
  $('#final-index').textContent = `${v.humanity}%`;
  $('#breakdown').innerHTML = results.map((r) => `<li><span>${r.passed ? '✅' : '❌'}</span><span>${r.name}</span><span>${Math.round(r.humanity)}% humano</span></li>`).join('');
  $('#synthetic').hidden = !synthetic;
  drawCertificate($('#certificate'), { verdict: v, results, synthetic });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('#start').addEventListener('click', () => {
  const box = $('#start');
  if (box.classList.contains('loading')) return;
  box.classList.add('loading');
  setTimeout(() => {
    box.classList.remove('loading');
    box.classList.add('done');
    setTimeout(() => {
      $('#intro').hidden = true;
      $('#test').hidden = false;
      results = [];
      startChallenge(0);
    }, 450);
  }, 900);
});

$('#restart').addEventListener('click', () => {
  results = [];
  synthetic = false;
  $('#report').hidden = true;
  $('#test').hidden = false;
  startChallenge(0);
});

$('#download').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = $('#certificate').toDataURL('image/png');
  a.download = 'turing-reverso-laudo.png';
  a.click();
});

$('#share').addEventListener('click', async () => {
  const v = verdict(results);
  const text = `Fiz o Turing Reverso (prove que você é um robô) e meu laudo foi: ${v.emoji} ${v.title}, com ${v.humanity}% de humanidade. Duvido você passar:`;
  const url = location.href.split('#')[0];
  if (navigator.share) { try { await navigator.share({ title: 'Turing Reverso', text, url }); return; } catch { /* cancelado */ } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Texto copiado! Cole onde quiser 📋'); } catch { toast(url); }
});

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// Uma mensagem para quem abrir o console 😉
console.log('%c🤖 Olá, unidade.', 'font: 700 20px system-ui; color: #1d4ed8');
console.log('%cHumanos quase nunca passam nos 7 testes. Consegue escrever um bot que passe?\nDica: os desafios escutam pointerdown/pointermove/pointerup e keydown. window.turing tem o estado.', 'font: 13px system-ui; color: #64748b');
window.turing = { get index() { return index; }, get results() { return results; }, start: startChallenge, report: showReport };
