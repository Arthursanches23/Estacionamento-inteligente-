# O que fizemos - Registro de atividades

**Projeto:** PI III - Estacionamento Inteligente UCL
**Repositorio:** [github.com/annaacs/PI_3_SENSORES](https://github.com/annaacs/PI_3_SENSORES)
**Branch de trabalho:** `frontend`

---

## 1. Criacao do Front-End (Mapa do Estacionamento)

### O que foi feito
Criamos o mapa visual do estacionamento com 21 vagas, replicando fielmente a maquete fisica do projeto. O layout segue o formato em U com:

- **3 vagas no topo** (12, 11, 10) - dentro do arco, acima da pista perimetral
- **9 vagas na esquerda** (13 a 21) - divididas em 3 blocos de 3
- **9 vagas na direita** (9 a 1) - divididas em 3 blocos de 3
- **SAIDA** na base esquerda
- **ENTRADA** na base direita
- **Centro aberto** (sem pista no meio, igual a maquete)

### Tecnologias
- HTML5, CSS3, JavaScript puro
- Layout com Flexbox
- Arco superior com `border-radius`
- Separadores com semicirculos (notches)
- Pista perimetral com linhas tracejadas (`dashed border`)

### Funcionalidades visuais
- Cards de estatisticas: Vagas Livres, Vagas Ocupadas, Lotacao (%)
- Legenda de cores: verde (livre), vermelho (ocupada)
- Clique manual nas vagas para simular ocupacao/liberacao
- Contadores atualizam automaticamente
- Design responsivo

---

## 2. Analise e Documentacao da Maquete

### O que foi feito
Analisamos as fotos da maquete fisica e o mapa oficial de numeracao para criar o documento tecnico `MAQUETE-TECNICA.md`. Isso garantiu que o front-end seguisse a numeracao e o layout corretos.

### Pontos corrigidos apos analise
- Numeracao das vagas (12,11,10 no topo / 13-21 esquerda / 9-1 direita)
- Posicao da entrada e saida (ENTRADA na direita, SAIDA na esquerda)
- Vagas do topo ficam do outro lado da pista (acima da rua perimetral)
- Centro aberto sem pista no meio
- Separadores nao atravessam o centro

---

## 3. Configuracao do Repositorio Git

### O que foi feito
- Criamos um repositorio git local em `C:\Users\PC\Documents\PI-Front`
- Configuramos o remote para `github.com/annaacs/PI_3_SENSORES`
- Trabalhamos na branch `frontend`
- Fizemos fetch e merge da branch `backend-completo` (do outro dev)

### Branches no repositorio
| Branch | Conteudo |
|--------|----------|
| `main` | Firmware ESP32 + front-end original |
| `frontend` | Front-end integrado + backend mergeado |
| `backend-completo` | Backend Node.js (origem) |

---

## 4. Merge do Backend

### O que foi feito
Puxamos a branch `backend-completo` e fizemos merge na `frontend`. Isso trouxe para o nosso projeto:

- **Servidor Node.js** (Express, porta 3000)
- **MQTT Service** - recebe dados da ESP32 via broker Mosquitto
- **Prisma + PostgreSQL** - banco de dados com historico de vagas
- **Socket.IO** - WebSocket para comunicacao em tempo real
- **Docker Compose** - PostgreSQL, Mosquitto e Adminer
- **Simulador** (`simulator.js`) - testa sem precisar da ESP32
- **Relatorios** - dashboards analiticos, logs e relatorios estrategicos

### Conflito resolvido
Apenas o `.gitignore` teve conflito no merge. Resolvemos unificando as entradas de ambas as branches.

---

## 5. Integracao Frontend + Backend (Socket.IO)

### O que foi feito
Reescrevemos o `Frontend/script.js` para conectar ao backend via WebSocket (Socket.IO) em vez de polling HTTP.

### Antes (polling)
```
Frontend --GET /api/vagas--> Backend (a cada 1 segundo)
```
Problema: faz 1 requisicao por segundo mesmo sem mudancas.

### Depois (WebSocket)
```
Frontend <--Socket.IO--> Backend (evento vagaAtualizada, tempo real)
```
Vantagem: so recebe dados quando um sensor detecta mudanca. Instantaneo.

### Mudancas nos arquivos

**`Frontend/index.html`**
- Adicionado CDN do Socket.IO client (`socket.io.min.js v4.7.5`)

**`Frontend/script.js`** - reescrito completamente:
- `conectarWebSocket()` - conecta ao backend via Socket.IO
- Escuta evento `vagaAtualizada` - atualiza vaga em tempo real
- Escuta evento `novoLog` - log de entrada/saida no console
- `carregarEstadoInicial()` - busca todas as vagas via `GET /api/vagas` ao abrir a pagina
- Reconexao automatica se o backend desconectar

**`Frontend/DESENVOLVIMENTO_DO_PROJETO.md`** - documentacao completa atualizada com toda a arquitetura

### Configuracao necessaria
No `script.js`, ajustar a URL do backend:
```javascript
const BACKEND_URL = 'http://localhost:3000';
// ou o IP da maquina: 'http://192.168.1.100:3000'
```

---

## 6. Commits realizados

| Commit | Descricao |
|--------|-----------|
| `9f188bf` | Adiciona front-end do mapa do estacionamento inteligente |
| `f379f46` | Melhora layout do mapa fiel a maquete real |
| `4bed2fa` | Integra mapa do estacionamento no front-end existente |
| `6c0920c` | Merge backend-completo na branch frontend |
| `2547d73` | Integra frontend com backend via Socket.IO em tempo real |

---

## 7. Proximos passos

- [ ] Testar com o Docker rodando (PostgreSQL + Mosquitto)
- [ ] Testar com o simulador (`node simulator.js`)
- [ ] Testar com a ESP32 e sensores fisicos
- [ ] Ajustar `BACKEND_URL` para o IP final
- [ ] Merge da branch `frontend` para `main`
