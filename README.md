<div align="center">

<img src="icon.svg" width="80" alt="Turing Reverso" />

# Turing Reverso

**Você já provou mil vezes que é humano. Agora prove que é um robô.**

Um CAPTCHA ao contrário: 7 testes que medem as imperfeições do corpo humano (tremor, hesitação, tempo de reação, falta de ritmo) para decidir se você é máquina o suficiente para entrar.

### [🤖 Fazer o teste](https://gabrieldlara22.github.io/turing-reverso)

![Zero dependências](https://img.shields.io/badge/depend%C3%AAncias-0-1d4ed8)
![Testes](https://img.shields.io/badge/testes-16%20passando-16a34a?logo=node.js&logoColor=fff)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)

<img src="docs/abertura.jpg" alt="Prove que você é um robô" width="760" />

</div>

---

## 🧪 Os 7 testes

Cada teste explora uma limitação real do corpo humano:

| # | Teste | O que denuncia você | Para passar |
|---|---|---|---|
| 1 | **Linha reta**: arraste o 🤖 até a caixa | Braços giram em arcos e a mão tem tremor de 8–12 Hz | desvio ≤ 1,5 px |
| 2 | **Centro exato**: clique no alvo | Precisão motora fina tem limite físico | erro ≤ 0,5 px |
| 3 | **Reflexo**: clique quando ficar verde | Olho → cérebro → dedo leva ~250 ms | < 50 ms |
| 4 | **Círculo perfeito**: desenhe à mão | Articulações não fazem curvas de raio constante | ≥ 99,5% perfeito |
| 5 | **Metrônomo**: 8 toques a cada 500 ms | Até bateristas variam ~10 ms | variação ≤ ±3 ms |
| 6 | **Processador**: 4 dígitos × 3 dígitos | Memória de trabalho humana | resposta em < 3 s |
| 7 | **Imobilidade**: não se mexa por 4 s | Tremor fisiológico constante | zero movimentos |

<img src="docs/desafios.jpg" alt="Desafios: linha reta, círculo e metrônomo" width="920" />

Depois de cada teste, o robô narrador explica **por que** você foi pego, com o número exato: "seu círculo é 96,4% perfeito", "seus intervalos variaram ±24 ms".

> 🤫 **Segredo do teste 7:** existe um jeito de um humano passar. Não vou contar qual.

## 📜 O laudo

No fim, você recebe um **Índice de Humanidade** e um certificado para compartilhar:

<div align="center">
<img src="docs/laudos.jpg" alt="Laudo de um humano e de um bot" width="760" />
<br /><sub>Esquerda: um humano simulado. Direita: um bot. Repare no aviso de "eventos sintéticos detectados".</sub>
</div>

| Testes aprovados | Laudo |
|---|---|
| 7 de 7 | 🤖 **ROBÔ CERTIFICADO** |
| 5–6 | 🦾 **CIBORGUE** |
| 2–4 | 🧑‍🔧 **HUMANO COM POTENCIAL** |
| 0–1 | 🧑 **HUMANO DEMAIS** |

## 👩‍💻 O desafio escondido para programadores

Humanos praticamente nunca tiram **ROBÔ CERTIFICADO**. Mas um **bot** tira.

O site detecta quando os eventos são gerados por código (`event.isTrusted === false`) e, em vez de bloquear, **parabeniza** o autor do bot no laudo. Ou seja, a única forma "legítima" de vencer é **escrever um robô de verdade**.

Abra o console (F12) para uma dica. Sim, é possível: durante o desenvolvimento, um bot automatizado passou nos 7 desafios em 5 de 5 execuções. Tente escrever o seu. 😉

## 🔬 A matemática por trás

Toda a análise está em [`src/judges.js`](src/judges.js), em funções puras e testadas:

- **Trajetória:** retidão (distância direta ÷ caminho percorrido), desvio máximo perpendicular à linha ideal e tremor (segunda diferença entre segmentos). Usa `getCoalescedEvents()` para capturar **todos** os pontos do mouse, não só um por quadro.
- **Círculo:** ajuste por mínimos quadrados (**método de Kåsa**) para achar o círculo ideal; a perfeição é `1 − desvio padrão dos raios ÷ raio médio`. A cobertura angular garante que é uma volta completa. Seu traço é colorido pelo erro em cada ponto.
- **Ritmo:** desvio padrão dos intervalos entre toques usando `event.timeStamp`, com precisão de microssegundos.
- **Reação:** o tempo começa no `requestAnimationFrame` seguinte à troca de cor, que é quando o verde realmente aparece na tela, e não quando o código manda trocar.
- **Precisão:** o alvo é posicionado para que o centro caia exatamente num pixel inteiro da tela. Assim, 0 px de erro é fisicamente possível.

## ✅ Testes

- **16 testes unitários** com geradores de "humanos sintéticos": trajetórias com perfil de velocidade *minimum-jerk*, curvatura e tremor gaussiano; círculos ovais com ruído; ritmo com variação de ±20 ms. Por exemplo, nenhum de **100 humanos simulados** passa no teste da linha reta.
- **Validado no navegador:** durante o desenvolvimento, um "humano" simulado tirou **HUMANO DEMAIS** (65%), e um bot tirou **ROBÔ CERTIFICADO** em 5 de 5 execuções.

## 🏗️ Estrutura

```
src/
├── judges.js        # os juízes: matemática de cada teste (puro, testável)
├── app.js           # os 7 desafios, narrador e fluxo
├── certificate.js   # laudo em canvas (1080×1350, formato de post)
└── style.css
```

## 🚀 Rodando localmente

Só precisa do [Node.js](https://nodejs.org) 18+.

```bash
npm start   # http://localhost:5173
npm test    # 16 testes
```

Funciona com mouse, trackpad e toque (celular).

## 📄 Licença

[MIT](LICENSE)
