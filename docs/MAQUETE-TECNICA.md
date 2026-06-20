# Análise Técnica da Maquete - Estacionamento Inteligente

## Formato Geral
- **Formato:** U invertido (arco no topo, aberto na base)
- **Proporção:** Mais alto que largo (vertical/alongado)
  - Arco: ~25% da altura total
  - Corpo (vagas): ~65%
  - Base: ~10%

---

## Base (Parte Inferior) - ENTRADA e SAÍDA
- As duas pernas se **separam** na base
- **ENTRADA:** lado **direito** (perna direita, de baixo para cima)
- **SAÍDA:** lado **esquerdo** (perna esquerda, de cima para baixo)
- Cada perna tem uma cancela/portão (retângulo cinza) na base
- Vão central aberto entre as duas pernas

---

## Rua Perimetral
- Contorna **todo** o U de forma contínua (esquerda → arco → direita)
- **Linha tracejada branca** no centro da via
- Curva suave e arredondada no topo
- Desce pelas laterais esquerda e direita
- Na base as duas laterais se **separam** (abertura)
- **NÃO tem entrada no topo** — a entrada é na base à direita

---

## Vagas 10, 11, 12 (Topo - Dentro do Arco)
- Ficam **dentro** do arco, logo abaixo da rua perimetral
- 3 vagas dispostas lado a lado: **12** (esquerda), **11** (centro), **10** (direita)
- Encostadas na rua do arco (lado de dentro)
- Cada vaga tem uma linha divisória central (traço vertical)

---

## Espaço Central Aberto
- Desce do arco até a base de forma **contínua**
- É **vazio/aberto** (cor do fundo aparece)
- **NÃO é uma rua** — não tem asfalto, tracejado ou qualquer elemento
- Divide a área interna em dois lados (esquerdo e direito)
- **Sem interrupção** — nada o corta horizontalmente

---

## Vagas Laterais (21 vagas no total)

### Formato das vagas
- Marcações horizontais com uma **linha divisória central** (traço branco)
- **Lado esquerdo:** vagas com linhas saindo para a **DIREITA** (direção centro)
- **Lado direito:** vagas com linhas saindo para a **ESQUERDA** (direção centro)

### Lado ESQUERDO - SAÍDA (de cima para baixo)
| Bloco      | Vagas          |
|------------|----------------|
| Superior   | 13, 14, 15     |
| Meio       | 16, 17, 18     |
| Inferior   | 19, 20, 21     |

### Lado DIREITO - ENTRADA (de cima para baixo)
| Bloco      | Vagas          |
|------------|----------------|
| Superior   | 9, 8, 7        |
| Meio       | 6, 5, 4        |
| Inferior   | 3, 2, 1        |

> **Nota:** No lado direito a numeração é decrescente de cima para baixo.
> A vaga 1 fica na parte mais baixa (perto da entrada).
> A vaga 21 fica na parte mais baixa do lado esquerdo (perto da saída).

---

## Separadores Entre Blocos
- Peças horizontais do mesmo material da maquete
- Ficam **dentro** de cada lado — **NÃO atravessam** o centro
- Funcionam como divisórias entre os grupos de 3 vagas
- São discretos e da mesma cor do asfalto
- Formato de encaixe entre blocos

---

## Resumo Visual (ASCII)

```
          ╭──────────────╮
          │  ┌──┬──┬──┐  │  ← Rua perimetral (tracejada)
          │  │12│11│10│  │  ← Vagas topo (dentro do arco)
          │  └──┴──┴──┘  │
          │               │
          │┌───┐     ┌───┐│
          ││13 │     │ 9 ││
          ││14 │     │ 8 ││  ← Bloco superior
          ││15 │     │ 7 ││
          │├───┤     ├───┤│  ← Separador (não cruza o centro)
          ││16 │     │ 6 ││
          ││17 │     │ 5 ││  ← Bloco meio
          ││18 │     │ 4 ││
          │├───┤     ├───┤│  ← Separador
          ││19 │     │ 3 ││
          ││20 │     │ 2 ││  ← Bloco inferior
          ││21 │     │ 1 ││
          │└───┘     └───┘│
          │               │
        SAÍDA           ENTRADA
          └──┘       └──┘
```
