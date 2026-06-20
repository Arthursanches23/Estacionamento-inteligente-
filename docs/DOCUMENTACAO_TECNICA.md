# Documentação Técnica - Sistema de Estacionamento Inteligente UCL

**Versão:** 1.0
**Última atualização:** 21 de Março de 2026
**Status:** Produção

---

## Índice

1. [Visão Geral](#visão-geral)
2. [Arquitetura do Sistema](#arquitetura-do-sistema)
3. [Descrição das Camadas](#descrição-das-camadas)
4. [API REST](#api-rest)
5. [WebSocket / Socket.IO](#websocket--socketio)
6. [Schema do Banco de Dados](#schema-do-banco-de-dados)
7. [Variáveis de Ambiente](#variáveis-de-ambiente)
8. [Configuração do Firmware ESP32](#configuração-do-firmware-esp32)
9. [Guia de Instalação Local](#guia-de-instalação-local)
10. [Troubleshooting](#troubleshooting)

---

## Visão Geral

O **Sistema de Estacionamento Inteligente UCL** é uma solução completa de monitoramento de vagas de estacionamento com:

- **21 vagas** monitoradas por sensores de luz
- **Detecção em tempo real** via MQTT
- **Dashboard web** com estatísticas e relatórios
- **Histórico financeiro** com cálculo automático de cobranças
- **Análise de dados** (rotatividade, padrões, evasão)

**Componentes principais:**
- 🤖 **Firmware**: ESP32 com sensores analógicos
- 📡 **Broker MQTT**: Mosquitto (Docker)
- 🗄️ **Backend**: Node.js + Express + Prisma
- 🗄️ **Database**: PostgreSQL
- 🌐 **Frontend**: HTML/CSS/JavaScript + Socket.IO

---

## Arquitetura do Sistema

```
┌─────────────────────────────────────────────────────────────┐
│                    DIAGRAMA DE FLUXO                         │
└─────────────────────────────────────────────────────────────┘

                         SENSOR (Luz)
                              │
                              ▼
                    ┌─────────────────┐
                    │     ESP32       │
                    │   Firmware      │
                    │ (analogRead →   │
                    │  ocupada bool)  │
                    └────────┬────────┘
                             │
                    Conexão WiFi + MQTT
                             │
                             ▼
                    ┌─────────────────────────┐
                    │  MQTT Broker            │
                    │  Mosquitto:1883         │
                    │ (estacionamento/vagas)  │
                    └────────┬────────────────┘
                             │
         JSON: {numero, ocupada}
                             │
                             ▼
              ┌──────────────────────────────┐
              │   BACKEND (Node.js)          │
              │   Port 3000                  │
              │  - Express (HTTP)            │
              │  - Socket.IO (WebSocket)     │
              │  - Prisma (ORM)              │
              └──────┬──────────────┬────────┘
                     │              │
        REST API    │              │ Eventos WebSocket
                     ▼              ▼
              ┌──────────────────────────────┐
              │   PostgreSQL Database        │
              │  - Vaga (status atual)       │
              │  - EventoVaga (histórico)    │
              │  - Configuracao (preços)     │
              └──────────────────────────────┘
                     │
                  Socket.IO: vagaAtualizada
                     │
                     ▼
        ┌─────────────────────────────────────┐
        │     FRONTEND (HTML/JS)              │
        │     http://localhost:5173           │
        │  - Mapa de 21 vagas                 │
        │  - Contadores em tempo real         │
        │  - Gráficos de relatórios           │
        │  - Histórico de transações          │
        └─────────────────────────────────────┘
```

---

## Descrição das Camadas

### 1. Firmware (ESP32)

**Arquivo:** `Firmware/main.cpp`
**Tecnologia:** Arduino C++ + PlatformIO

#### Sensores
- **Tipo:** Sensor de luz analógico (LDR)
- **Pinos:** Configurados em array `pinSensores[21]`
- **Valor máximo:** 4095 (10-bit ADC)
- **Leitura:** Média de 5 leituras com delay de 2ms cada

#### Lógica de Ocupação
```cpp
#define VAGA_OCUPADA 1800    // Ocupada se valor < 1800 (escuro)
#define VAGA_LIVRE 2200      // Livre se valor > 2200 (claro)
```

#### Pinagem ESP32
```
Vaga 1-7:   Pinos 1, 2, 3, 19, 20, 21, 4
Vaga 8-13:  Pinos 5, 6, 16, 17, 18, 10
Vaga 14-21: Pinos 11, 12, 7, 8, 9, 13, 14, 15
```

#### Ciclo de Operação
1. `setup()`: Inicia Serial (115200 baud), configura pinos como INPUT
2. `loop()`: A cada 200ms:
   - Atualiza status de cada vaga
   - Se houver mudança, imprime via Serial
   - Imprime contadores (livres/ocupadas)

#### Saída Serial Esperada
```
Vaga 1 -> OCUPADA
Vagas livres: 18
Vagas ocupadas: 3
```

#### TODO: WiFi + MQTT (a implementar)
```cpp
#include <WiFi.h>
#include <PubSubClient.h>

const char* ssid = "SEU_WIFI";
const char* password = "SENHA";
const char* mqtt_server = "192.168.1.100"; // IP do Backend

// Conectar WiFi em setup()
WiFi.begin(ssid, password);
while (WiFi.status() != WL_CONNECTED) { delay(500); }

// Cliente MQTT
WiFiClient espClient;
PubSubClient client(espClient);
client.setServer(mqtt_server, 1883);

// Publicar quando houver mudança:
String payload = "{\"numero\":" + String(i+1) + ",\"ocupada\":" +
                 String(vagas[i]->ocupada ? "true" : "false") + "}";
client.publish("estacionamento/vagas", payload.c_str());
```

---

### 2. MQTT Broker (Mosquitto)

**Endereço:** `mqtt://localhost:1883`
**Container Docker:** `mosquitto:latest`

#### Tópicos
- **estacionamento/vagas**: Recebe mensagens dos sensores
  - Publicado por: Firmware (ESP32)
  - Consumido por: Backend (Node.js)
  - Formato: JSON `{numero: Int, ocupada: Boolean}`
  - Exemplo: `{"numero": 5, "ocupada": true}`

#### Arquivo de Configuração
```
# docker-compose.yml
mosquitto:
  image: eclipse-mosquitto:latest
  ports:
    - "1883:1883"
  volumes:
    - ./mosquitto/config:/mosquitto/config
```

---

### 3. Backend (Node.js + Express)

**Porta:** 3000
**Estrutura:**
```
Backend/
├── server.js              # Entrada principal (HTTP + Socket.IO)
├── app.js                 # Express app
├── package.json           # Dependências
├── .env                   # Variáveis de ambiente
├── simulator.js           # Simula ESP32 para testes
├── services/
│   └── mqttService.js     # Cliente MQTT e lógica de eventos
├── controllers/
│   ├── vagaController.js  # GET /api/vagas
│   ├── relatorioController.js  # Estatísticas e relatórios
│   └── configuracaoController.js  # Preços e configuração
├── routes/
│   ├── vagaRoutes.js
│   ├── relatorioRoutes.js
│   └── configuracaoRoutes.js
└── prisma/
    └── schema.prisma      # Schema do banco de dados
```

#### Fluxo de Dados

1. **Recebimento MQTT:**
   ```javascript
   cliente.on('message', async (topico, mensagem) => {
       const dados = JSON.parse(mensagem.toString());
       // {numero: 5, ocupada: true}
   });
   ```

2. **Atualização no Banco:**
   ```javascript
   const vaga = await prisma.vaga.upsert({
       where: { numero: dados.numero },
       update: { ocupada: dados.ocupada },
       create: { numero: dados.numero, ocupada: dados.ocupada }
   });
   ```

3. **Registro de Evento:**
   - Se `ocupada = true`: Cria novo `EventoVaga`
   - Se `ocupada = false`: Busca evento aberto, calcula tempo e valor

4. **Emissão WebSocket:**
   ```javascript
   io.emit('vagaAtualizada', { numero: vaga.numero, ocupada: vaga.ocupada });
   ```

---

### 4. Frontend (HTML/JavaScript)

**URL:** `http://localhost:5173`
**Tecnologia:** Vanilla JavaScript + Socket.IO client

#### Estrutura
```
Frontend/
├── index.html      # Markup (21 vagas + gráficos)
└── script.js       # Lógica (WebSocket + API calls)
```

#### Inicialização
1. Conecta ao WebSocket do backend
2. Faz `GET /api/vagas` para carregar estado inicial
3. Escuta eventos `vagaAtualizada` em tempo real
4. Atualiza DOM com classes CSS (`.livre` / `.ocupada`)

#### Elementos DOM
```html
<div class="vaga" data-vaga="1">Vaga 01</div>
<div class="vaga" data-vaga="2">Vaga 02</div>
<!-- ... até Vaga 21 -->
```

#### JavaScript
```javascript
// Conexão WebSocket
const socket = io('http://localhost:3000');

// Atualizar vaga quando backend emite evento
socket.on('vagaAtualizada', (dados) => {
    atualizarVaga(dados.numero, dados.ocupada);
});

// Função que muda a cor
function atualizarVaga(numero, ocupada) {
    const elemento = document.querySelector(`[data-vaga="${numero}"]`);
    if (ocupada) {
        elemento.classList.add('ocupada');
        elemento.classList.remove('livre');
    } else {
        elemento.classList.add('livre');
        elemento.classList.remove('ocupada');
    }
    atualizarContadores();
}
```

---

## API REST

### Base URL
```
http://localhost:3000/api
```

### Vagas

#### GET /vagas
Lista todas as vagas com status atual.

**Response (200):**
```json
[
  { "id": 1, "numero": 1, "ocupada": false, "atualizadoEm": "2026-03-21T14:30:00Z" },
  { "id": 2, "numero": 2, "ocupada": true, "atualizadoEm": "2026-03-21T14:29:15Z" }
]
```

---

### Relatórios

#### GET /relatorios/estatisticas
Dashboard com resumo rápido.

**Response (200):**
```json
{
  "total": 21,
  "livres": 18,
  "ocupadas": 3,
  "acessosHoje": 42
}
```

---

#### GET /relatorios/historico
Últimas 100 transações.

**Response (200):**
```json
[
  {
    "vaga": "Vaga 05",
    "entrada": "2026-03-21T14:30:00Z",
    "saida": "2026-03-21T14:45:30Z",
    "tempoOcupado": "15 min"
  },
  {
    "vaga": "Vaga 12",
    "entrada": "2026-03-21T14:50:00Z",
    "saida": "Estacionado",
    "tempoOcupado": "Rodando..."
  }
]
```

---

#### GET /relatorios/demanda
Picos de entrada/saída por hora e distribuição semanal.

**Response (200):**
```json
{
  "fluxoHorario": [
    { "hora": "00h", "entradas": 2, "saidas": 1 },
    { "hora": "01h", "entradas": 0, "saidas": 0 },
    { "hora": "08h", "entradas": 15, "saidas": 3 },
    ...
  ],
  "distribuicaoSemanal": [
    { "dia": "Segunda", "totalMovimentacoes": 120 },
    { "dia": "Terça", "totalMovimentacoes": 135 },
    ...
  ]
}
```

---

#### GET /relatorios/ranking
Saúde dos sensores e ranking de uso.

**Response (200):**
```json
[
  {
    "vaga": "Vaga 05",
    "totalUsos": 145,
    "tempoAcumuladoMinutos": 2340,
    "ultimaAtividade": "21/03/2026 14:45:30",
    "horasInativa": "0h",
    "statusSaude": "✅ Operacional"
  },
  {
    "vaga": "Vaga 21",
    "totalUsos": 0,
    "tempoAcumuladoMinutos": 0,
    "ultimaAtividade": "Nunca usada",
    "horasInativa": "N/A",
    "statusSaude": "❌ Sem Uso (Verificar Sensor)"
  }
]
```

---

#### GET /relatorios/permanencia
Análise financeira e padrões de permanência.

**Response (200):**
```json
{
  "metricasGerais": {
    "totalVeiculos": 250,
    "ticketMedio": "R$ 12.50",
    "faturamentoTotal": "R$ 3125.00",
    "perdaEstimadaTolerancia": "R$ 150.00"
  },
  "distribuicaoTempo": {
    "curta": 120,
    "media": 85,
    "longa": 45
  },
  "analiseRentabilidade": [
    { "hora": "08h", "valorGerado": "R$ 180.50" },
    { "hora": "09h", "valorGerado": "R$ 220.30" },
    ...
  ]
}
```

---

#### GET /relatorios/analiseDiasSemana
Rotatividade e tempo médio por dia da semana (últimos 30 dias).

**Response (200):**
```json
[
  { "dia": "Domingo", "rotatividade": 45, "tempoMedio": 18 },
  { "dia": "Segunda", "rotatividade": 95, "tempoMedio": 25 },
  { "dia": "Terça", "rotatividade": 102, "tempoMedio": 26 },
  ...
]
```

---

### Exportação (CSV)

#### GET /relatorios/exportar/demanda
Download CSV com curva de demanda (24 horas).

**Arquivo:** `relatorio_01_demanda_fluxo.csv`

---

#### GET /relatorios/exportar/saude
Download CSV com diagnóstico de sensores.

**Arquivo:** `relatorio_02_diagnostico_sensores.csv`

---

#### GET /relatorios/exportar/permanencia
Download CSV com análise financeira.

**Arquivo:** `relatorio_03_financeiro_analitico.csv`

---

### Configuração

#### GET /configuracoes
Retorna preço/hora e tempo de tolerância.

**Response (200):**
```json
{
  "id": 1,
  "precoHora": 10.0,
  "tempoToleranciaMinutos": 15
}
```

---

#### PATCH /configuracoes
Atualiza configuração (admin).

**Request:**
```json
{
  "precoHora": 12.0,
  "tempoToleranciaMinutos": 20
}
```

**Response (200):**
```json
{
  "id": 1,
  "precoHora": 12.0,
  "tempoToleranciaMinutos": 20,
  "atualizadoEm": "2026-03-21T14:30:00Z"
}
```

---

## WebSocket / Socket.IO

### Conexão
```javascript
const socket = io('http://localhost:3000');
```

### Eventos Emitidos pelo Backend

#### vagaAtualizada
Enviado quando há mudança no status de uma vaga.

**Payload:**
```json
{
  "numero": 5,
  "ocupada": true
}
```

**Escutador Frontend:**
```javascript
socket.on('vagaAtualizada', (dados) => {
    console.log(`Vaga ${dados.numero} agora está ${dados.ocupada ? 'ocupada' : 'livre'}`);
});
```

---

#### novoLog
Enviado quando há entrada/saída de veículo.

**Payload:**
```json
{
  "texto": "[14:30:15] 🚗 Entrada registrada na Vaga 5",
  "tipo": "entrada"
}
```

ou

```json
{
  "texto": "[14:45:30] 💨 Saída da Vaga 5 | Tempo: 15 min | Cobrado: R$ 2.50",
  "tipo": "saida"
}
```

---

## Schema do Banco de Dados

**Tecnologia:** PostgreSQL + Prisma ORM

### Tabela: Configuracao
```sql
CREATE TABLE Configuracao (
  id                     INT PRIMARY KEY,
  precoHora              FLOAT DEFAULT 10.0,
  tempoToleranciaMinutos INT DEFAULT 15,
  atualizadoEm          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

### Tabela: Vaga
```sql
CREATE TABLE Vaga (
  id            INT PRIMARY KEY AUTO_INCREMENT,
  numero        INT UNIQUE NOT NULL,
  ocupada       BOOLEAN DEFAULT false,
  atualizadoEm TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

### Tabela: EventoVaga
```sql
CREATE TABLE EventoVaga (
  id                INT PRIMARY KEY AUTO_INCREMENT,
  vagaId            INT NOT NULL FOREIGN KEY REFERENCES Vaga(id),
  horaEntrada       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  horaSaida         TIMESTAMP NULL,
  tempoTotalMinutos INT NULL,
  valorCobrado      FLOAT NULL
);
```

### Relacionamentos
- Vaga → EventoVaga (1 para muitos)
  - Cada vaga pode ter vários eventos no histórico
  - Exclusão em cascata (opcional)

---

## Variáveis de Ambiente

**Arquivo:** `Backend/.env`

```env
# Banco de Dados
DATABASE_URL="postgresql://admin:adminpassword@localhost:5432/estacionamento"

# Servidor
PORT=3000

# MQTT (opcional, valores padrão estão em mqttService.js)
MQTT_URL="mqtt://localhost:1883"
MQTT_TOPIC="estacionamento/vagas"
```

### Exemplo Completo
```env
DATABASE_URL="postgresql://admin:password123@db.server.com:5432/parking_db"
PORT=3000
MQTT_URL="mqtt://192.168.1.50:1883"
MQTT_TOPIC="parking/slots"
NODE_ENV="production"
```

---

## Configuração do Firmware ESP32

### Pré-requisitos
- PlatformIO IDE (VS Code extension)
- ESP32 Dev Kit v1
- Sensores LDR (Light Dependent Resistor)

### Arquivo: platformio.ini
```ini
[env:esp32dev]
platform = espressif32
board = esp32dev
framework = arduino
lib_deps =
    knolleary/PubSubClient@^2.8
    bblanchon/ArduinoJson@^6.21.0
```

### Arquivo: main.cpp (WiFi + MQTT)
```cpp
#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// Configuração WiFi
const char* ssid = "SEU_SSID";
const char* password = "SUA_SENHA";

// Configuração MQTT
const char* mqtt_server = "192.168.1.100";  // IP do Backend
const int mqtt_port = 1883;
const char* mqtt_topic = "estacionamento/vagas";

WiFiClient espClient;
PubSubClient client(espClient);

// ... rest of code

void setup_wifi() {
    delay(10);
    Serial.println();
    Serial.print("Conectando WiFi: ");
    Serial.println(ssid);

    WiFi.mode(WIFI_STA);
    WiFi.begin(ssid, password);

    int attempts = 0;
    while (WiFi.status() != WL_CONNECTED && attempts < 20) {
        delay(500);
        Serial.print(".");
        attempts++;
    }

    Serial.println("");
    if (WiFi.status() == WL_CONNECTED) {
        Serial.println("WiFi Conectado!");
        Serial.print("IP: ");
        Serial.println(WiFi.localIP());
    } else {
        Serial.println("Falha ao conectar WiFi");
    }
}

void reconnect() {
    while (!client.connected()) {
        Serial.print("Conectando MQTT...");
        if (client.connect("ESP32_Parking")) {
            Serial.println("Conectado!");
        } else {
            Serial.print("Falha, rc=");
            Serial.println(client.state());
            delay(5000);
        }
    }
}

void publishStatus(int vaga_numero, bool ocupada) {
    StaticJsonDocument<64> doc;
    doc["numero"] = vaga_numero;
    doc["ocupada"] = ocupada;

    char buffer[128];
    serializeJson(doc, buffer);

    client.publish(mqtt_topic, buffer);
}

void setup() {
    Serial.begin(115200);
    Serial.println("Sistema de Estacionamento Inteligente");

    setup_wifi();
    client.setServer(mqtt_server, mqtt_port);

    // ... inicializar sensores
}

void loop() {
    if (!client.connected()) {
        reconnect();
    }
    client.loop();

    bool mudanca = false;
    for (int i = 0; i < NUM_VAGAS; i++) {
        if (vagas[i]->atualStatus()) {
            mudanca = true;
            int numero = i + 1;
            bool ocupada = vagas[i]->ocupada;

            publishStatus(numero, ocupada);

            Serial.print("Vaga ");
            Serial.print(numero);
            Serial.println(ocupada ? " -> OCUPADA" : " -> LIVRE");
        }
    }

    if (mudanca) {
        Serial.print("Vagas livres: ");
        Serial.println(contLivres());
        Serial.print("Vagas ocupadas: ");
        Serial.println(NUM_VAGAS - contLivres());
    }

    delay(INTERVALO_LEITURA);
}
```

### Pinagem Sugerida
```
ESP32 Pin    →  Sensor LDR
GPIO1/A0     →  Vaga 1
GPIO2/A1     →  Vaga 2
GPIO3/A2     →  Vaga 3
GPIO19/A3    →  Vaga 4
GPIO20/A4    →  Vaga 5
GPIO21/A5    →  Vaga 6
GPIO4/A6     →  Vaga 7
GPIO5/A7     →  Vaga 8
GPIO6/A8     →  Vaga 9
GPIO16/A9    →  Vaga 10
GPIO17/A10   →  Vaga 11
GPIO18/A11   →  Vaga 12
GPIO10/A12   →  Vaga 13
GPIO11/A13   →  Vaga 14
GPIO12/A14   →  Vaga 15
GPIO7/A15    →  Vaga 16
GPIO8/A16    →  Vaga 17
GPIO9/A17    →  Vaga 18
GPIO13/A18   →  Vaga 19
GPIO14/A19   →  Vaga 20
GPIO15/A20   →  Vaga 21

GND          →  GND dos sensores
3.3V         →  VCC dos sensores (com resistor pull-up apropriado)
```

---

## Guia de Instalação Local

### 1. Pré-requisitos
```bash
# Node.js 18+ e npm
node --version
npm --version

# Docker e Docker Compose
docker --version
docker-compose --version

# Git
git --version
```

### 2. Clonar Repositório
```bash
git clone <repo-url>
cd PI-Front
```

### 3. Instalar Backend
```bash
cd Backend
npm install
```

### 4. Criar Arquivo .env
```bash
cd Backend
cat > .env << EOF
DATABASE_URL="postgresql://admin:adminpassword@localhost:5432/estacionamento"
PORT=3000
MQTT_URL="mqtt://localhost:1883"
EOF
```

### 5. Iniciar Infraestrutura (Docker)
```bash
# Na raiz do projeto
docker-compose up -d

# Verificar se está rodando
docker ps
```

### 6. Rodar Migrations do Prisma
```bash
cd Backend
npx prisma migrate dev --name init
```

### 7. Iniciar Backend
```bash
cd Backend
node server.js
```

Esperado:
```
🚀 Servidor a correr na porta 3000
📡 Conectado ao Broker MQTT com sucesso!
```

### 8. Em Outro Terminal: Iniciar Frontend
```bash
npm run dev
```

Esperado:
```
Listening on http://localhost:5173
```

### 9. Em Outro Terminal: Rodar Simulator (Testes)
```bash
cd Backend
node simulator.js
```

Esperado:
```
🤖 Simulador conectado ao MQTT!
📤 Pacote enviado: Vaga 1
📤 Pacote enviado: Vaga 2
...
```

### 10. Abrir no Navegador
```
http://localhost:5173
```

---

## Troubleshooting

### Erro: "Cannot find module 'dotenv'"
**Solução:**
```bash
cd Backend
npm install dotenv
```

### Erro: "ECONNREFUSED localhost:5432"
**Problema:** PostgreSQL não está rodando.

**Solução:**
```bash
docker-compose up -d postgres
docker ps  # Verificar se está rodando
```

### Erro: "Cannot find module 'socket.io'"
**Problema:** node_modules ausente.

**Solução:**
```bash
cd Backend
npm install
```

### Frontend não conecta ao Backend
**Problema:** Porta 3000 bloqueada ou CORS incorreto.

**Solução:**
```javascript
// Verificar em Frontend/script.js
const BACKEND_URL = 'http://localhost:3000';  // Correto
// ou
const BACKEND_URL = 'http://127.0.0.1:3000';  // Alternativa
```

### MQTT não recebe mensagens
**Problema:** Simulator não conecta ou broker não está rodando.

**Solução:**
```bash
# Verificar se Mosquitto está rodando
docker ps | grep mosquitto

# Se não estiver:
docker-compose up -d mosquitto
```

### Vagas não atualizam no Frontend
**Problema:** WebSocket não está conectado.

**Solução:**
1. Abrir DevTools (F12)
2. Ir em Console
3. Verificar se há erro de conexão
4. Testar: `socket.emit('test')` deve aparecer no servidor

### Prism Error: "Raw SQL was executed..."
**Problema:** Banco desincronizado com schema.

**Solução:**
```bash
cd Backend
npx prisma db push --force-reset  # ⚠️ Apaga dados!
# ou
npx prisma migrate deploy
```

---

## Informações Adicionais

### Performance
- WebSocket reduz latência vs polling
- 200ms entre leituras de sensores (configurável)
- Banco indexado por `numero` e `vagaId` para query rápida

### Segurança (Futuro)
- [ ] Autenticação JWT para admin
- [ ] Validação de entrada (número de vaga 1-21)
- [ ] Rate limiting em APIs públicas
- [ ] Encriptação de credenciais WiFi no firmware

### Escalabilidade
- Backend stateless (pod-ready)
- MQTT permite múltiplos ESP32
- PostgreSQL suporta replicação
- Frontend servido via CDN

---

## Contato & Suporte

**Projeto:** Sistema de Estacionamento Inteligente UCL
**Última atualização:** 21 de Março de 2026
**Status:** Produção (v1.0)
