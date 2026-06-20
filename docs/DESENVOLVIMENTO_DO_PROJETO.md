# Desenvolvimento do Projeto - Estacionamento Inteligente UCL

**Projeto:** PI III - Projeto Integrador III
**Instituicao:** UCL
**Repositorio:** [github.com/annaacs/PI_3_SENSORES](https://github.com/annaacs/PI_3_SENSORES)

---

## 1. Visao Geral

Sistema de estacionamento inteligente que utiliza sensores LDR conectados a uma ESP32 para detectar a ocupacao de 21 vagas em tempo real. O front-end exibe um mapa visual fiel a maquete fisica do projeto, com atualizacao automatica via WebSocket (Socket.IO).

### Arquitetura do Sistema

```
  [Sensores LDR]  -->  [ESP32]  --MQTT-->  [Backend Node.js]  --WebSocket-->  [Frontend Web]
   (21 sensores)       (main.cpp)          (Express + Prisma)                 (index.html)
                                                  |
                                           [PostgreSQL]
                                           (historico)
```

### Fluxo de Dados

1. **ESP32** le os sensores LDR e publica no topico MQTT `estacionamento/vagas`
2. **Mosquitto** (broker MQTT) recebe e repassa a mensagem
3. **Backend** (Node.js) escuta o MQTT, salva no PostgreSQL e emite via WebSocket
4. **Frontend** recebe pelo Socket.IO e atualiza o mapa em tempo real

---

## 2. Componentes do Sistema

### 2.1 Firmware ESP32 (`src/main.cpp`) - PRONTO

- Leitura de **21 sensores LDR** via portas analogicas
- Logica de histerese para evitar leituras falsas:
  - `VAGA_OCUPADA`: leitura < 1800 (pouca luz = carro presente)
  - `VAGA_LIVRE`: leitura > 2200 (muita luz = vaga livre)
- Media de 5 leituras por sensor para reduzir ruido
- Saida via Serial (115200 baud) com status de cada vaga
- Mapeamento de pinos:
  ```
  Pinos: {1, 2, 3, 19, 20, 21, 4, 5, 6, 16, 17, 18, 10, 11, 12, 7, 8, 9, 13, 14, 15}
  ```

### 2.2 Backend (`src/`) - PRONTO

**Tecnologias:** Node.js, Express, Socket.IO, MQTT, Prisma, PostgreSQL

**Estrutura:**
| Arquivo | Descricao |
|---------|-----------|
| `src/server.js` | Servidor HTTP + WebSocket (porta 3000) |
| `src/app.js` | Configuracao Express e rotas |
| `src/services/mqttService.js` | Escuta MQTT e emite eventos WebSocket |
| `src/controllers/vagaController.js` | Lista vagas (GET /api/vagas) |
| `src/controllers/relatorioController.js` | Dashboards e relatorios |
| `src/controllers/configuracaoController.js` | Preco/hora e tolerancia |
| `src/routes/` | Definicao de rotas da API |
| `prisma/schema.prisma` | Schema do banco de dados |
| `docker-compose.yml` | PostgreSQL + Mosquitto + Adminer |
| `simulator.js` | Simulador de sensores para testes |

**Eventos WebSocket emitidos pelo backend:**
| Evento | Dados | Descricao |
|--------|-------|-----------|
| `vagaAtualizada` | `{ numero, ocupada }` | Quando um sensor detecta mudanca |
| `novoLog` | `{ texto, tipo }` | Log de entrada/saida para guarita |

**Endpoints REST:**
| Metodo | Rota | Descricao |
|--------|------|-----------|
| GET | `/api/vagas` | Lista todas as 21 vagas com status atual |
| GET | `/api/relatorios/...` | Dashboards e relatorios |
| GET/PUT | `/api/configuracoes` | Preco por hora e tolerancia |

**Banco de dados (PostgreSQL via Prisma):**
- `Vaga` - status atual de cada vaga (numero, ocupada)
- `EventoVaga` - historico de entradas/saidas (hora, tempo, valor cobrado)
- `Configuracao` - preco por hora (R$10) e tolerancia (15 min)

### 2.3 Front-End (`Frontend/`) - PRONTO

**Arquivos:**
| Arquivo | Descricao |
|---------|-----------|
| `index.html` | Pagina principal com mapa, cards de estatisticas e estilos |
| `script.js` | Conexao WebSocket (Socket.IO) + carga inicial via API REST |

**Funcionalidades:**
- Mapa visual das 21 vagas em formato U (fiel a maquete)
- **Atualizacao em tempo real via WebSocket** (Socket.IO)
- Carga inicial via API REST (`GET /api/vagas`)
- Cards de estatisticas: Vagas Livres, Vagas Ocupadas, Lotacao (%)
- Legenda com cores: verde (livre), vermelho (ocupada)
- Clique manual nas vagas para teste sem backend
- Labels de SAIDA (esquerda) e ENTRADA (direita)
- Design responsivo

**Layout do mapa (numeracao oficial):**
```
              +---------------------+
              |   12    11    10    |  <- Vagas do topo (dentro do arco)
              +--+               +--+
    ESQUERDA     |               |     DIREITA
   +-----+      |               |      +-----+
   |  13 |      |               |      |  9  |
   |  14 |      |               |      |  8  |
   |  15 |      |    CENTRO     |      |  7  |
   +-----+      |    ABERTO     |      +-----+
   |  16 |      |               |      |  6  |
   |  17 |      |               |      |  5  |
   |  18 |      |               |      |  4  |
   +-----+      |               |      +-----+
   |  19 |      |               |      |  3  |
   |  20 |      |               |      |  2  |
   |  21 |      |               |      |  1  |
   +-----+      |               |      +-----+
      SAIDA ^   +---------------+   ^ ENTRADA
```

**Funcao de integracao (no index.html):**
```javascript
// O script.js chama automaticamente quando recebe dados do WebSocket:
atualizarVaga(numero, ocupada);
// Exemplo: atualizarVaga(5, true);  -> marca vaga 5 como ocupada
// Exemplo: atualizarVaga(5, false); -> marca vaga 5 como livre
```

---

## 3. Como rodar o projeto completo

### 3.1 Subir a infraestrutura (Docker)
```bash
docker-compose up -d
```
Isso sobe:
- **PostgreSQL** na porta 5432
- **Mosquitto** (MQTT broker) na porta 1883
- **Adminer** (visualizador do banco) na porta 8080

### 3.2 Configurar e iniciar o backend
```bash
npm install
npx prisma migrate dev
node src/server.js
```
O backend roda na porta **3000**.

### 3.3 Abrir o front-end
Abrir `Frontend/index.html` no navegador. Ele conecta automaticamente ao backend via WebSocket.

### 3.4 Testar sem ESP32
```bash
node simulator.js
```
O simulador publica dados MQTT como se fosse a ESP32.

### 3.5 Firmware ESP32
Compilar e enviar `src/main.cpp` para a placa ESP32 via PlatformIO ou Arduino IDE.

---

## 4. Configuracao

### URL do backend (script.js)
```javascript
const BACKEND_URL = 'http://localhost:3000';
```
Ajustar para o IP da maquina onde o backend roda.

### Preco e tolerancia (via API ou banco)
- Preco por hora: R$ 10,00 (padrao)
- Tolerancia: 15 minutos (padrao)

---

## 5. Branches

| Branch | Conteudo |
|--------|----------|
| `main` | Firmware ESP32 (`src/main.cpp`) + front-end original |
| `frontend` | Front-end com mapa fiel a maquete + integracao Socket.IO + backend |
| `backend-completo` | Backend Node.js com MQTT, Prisma, WebSocket e relatorios |

---

## 6. Tecnologias

| Componente | Tecnologia |
|------------|------------|
| Microcontrolador | ESP32 |
| Sensores | LDR (Light Dependent Resistor) x21 |
| Firmware | C++ / Arduino Framework |
| Front-end | HTML5, CSS3, JavaScript, Socket.IO Client |
| Backend | Node.js, Express, Socket.IO |
| Comunicacao IoT | MQTT (Mosquitto) |
| Banco de dados | PostgreSQL |
| ORM | Prisma |
| Infraestrutura | Docker Compose |

---

## 7. Checklist de Integracao

- [x] Firmware ESP32 lendo 21 sensores LDR
- [x] Backend recebendo dados via MQTT
- [x] Backend salvando no PostgreSQL
- [x] Backend emitindo via WebSocket (Socket.IO)
- [x] API REST para carga inicial (`GET /api/vagas`)
- [x] Front-end com mapa visual fiel a maquete
- [x] Front-end conectando via Socket.IO
- [x] Contadores atualizando em tempo real
- [ ] Testes com a maquete fisica (sensores + front simultaneos)
- [ ] Merge da branch `frontend` para `main`
