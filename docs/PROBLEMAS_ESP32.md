# Problemas Identificados - ESP32 (Firmware)

> Documento gerado em 21/03/2026 — para revisão e correção no próximo dia de trabalho.

---

## PROBLEMA 1 — Pinos GPIO Inválidos para ADC (CRÍTICO)

O array `pinSensores` no `Firmware/main.cpp` usa pinos **1 a 21**, que **NÃO são pinos ADC válidos** no ESP32.

- `analogRead()` nesses pinos retorna valores incorretos/lixo
- O firmware **compila normalmente**, mas **não funciona no hardware real**
- O ESP32 possui apenas **6 pinos ADC1 utilizáveis com WiFi ativo**

### Pinos ADC1 Válidos (funcionam com WiFi)

| GPIO | Canal ADC   | Observação                              |
|------|-------------|-----------------------------------------|
| 32   | ADC1_CH4    | OK para uso geral                       |
| 33   | ADC1_CH5    | OK para uso geral                       |
| 34   | ADC1_CH6    | Somente entrada (sem pull-up interno)   |
| 35   | ADC1_CH7    | Somente entrada (sem pull-up interno)   |
| 36   | ADC1_CH0    | Somente entrada (VP)                    |
| 39   | ADC1_CH3    | Somente entrada (VN)                    |

**Conclusão:** Com apenas 6 pinos ADC1, é impossível ler 21 sensores LDR diretamente. Precisamos de uma solução de hardware adicional.

---

## PROBLEMA 2 — Conflito ADC2 + WiFi (CRÍTICO)

Mesmo que se utilizassem pinos ADC2 (GPIO 0, 2, 4, 12-15, 25-27), eles **ficam indisponíveis quando o WiFi está ativo**.

- O ESP32 usa o módulo ADC2 internamente para gerenciar a conexão WiFi
- Qualquer `analogRead()` em pinos ADC2 retorna valores erráticos/aleatórios com WiFi ligado
- Isso é uma **limitação de hardware** do ESP32, não tem solução por software

**Impacto:** Mesmo adicionando os pinos ADC2 ao array, as leituras seriam inválidas enquanto o WiFi estiver conectado (que é 100% do tempo de operação).

---

## PROBLEMA 3 — Sem Debounce na Leitura dos Sensores (IMPORTANTE)

A função `atualStatus()` faz leitura direta do sensor sem nenhum tipo de debounce ou filtragem.

- Ruído elétrico pode causar leituras falsas
- A vaga pode oscilar entre "livre" e "ocupada" rapidamente (flickering)
- Cada oscilação gera um evento MQTT → cria registros falsos no banco de dados

### Solução Recomendada
```cpp
// Média móvel de 5 leituras
int leituraFiltrada(int pin) {
    int soma = 0;
    for (int i = 0; i < 5; i++) {
        soma += analogRead(pin);
        delay(10);
    }
    return soma / 5;
}
```

---

## PROBLEMA 4 — Sem Watchdog Timer (IMPORTANTE)

Se o ESP32 travar (loop infinito, crash de memória, exceção não tratada), ele **não reinicia automaticamente**.

- O dispositivo fica morto até alguém fisicamente resetar
- Em um estacionamento real, isso significa parar de reportar vagas sem aviso

### Solução Recomendada
```cpp
#include <esp_task_wdt.h>

void setup() {
    esp_task_wdt_init(30, true); // Watchdog de 30 segundos
    esp_task_wdt_add(NULL);
}

void loop() {
    esp_task_wdt_reset(); // Reseta o watchdog a cada iteração
    // ... resto do código
}
```

---

## PROBLEMA 5 — Credenciais WiFi Hardcoded (MENOR)

O SSID e senha do WiFi estão diretamente no código fonte como constantes.

- Aceitável para protótipo acadêmico (PI)
- Em produção, usar **WiFiManager** (portal de configuração) ou **NVS** (memória não-volátil)
- Risco: qualquer pessoa com acesso ao código vê a senha da rede

---

## PROBLEMA 6 — Sem OTA Update (MENOR)

Para atualizar o firmware, é necessário conectar o ESP32 via USB fisicamente.

- Em um estacionamento com ESP32 em locais de difícil acesso, isso é impraticável
- Solução: implementar **ArduinoOTA** para atualização remota via WiFi

---

## SOLUÇÕES PARA 21 VAGAS COM ESP32

### Opção A: Multiplexador Analógico (Recomendada para PI)

Usar **2x CD74HC4067** (multiplexador de 16 canais analógicos):

- Cada multiplexador conecta 16 sensores a **1 pino ADC1**
- Seleção do canal via 4 pinos digitais (S0-S3)
- 2 multiplexadores = 32 canais (sobram 11 para expansão futura)

**Pinos necessários:**
| Função | GPIO | Quantidade |
|--------|------|------------|
| ADC1 (leitura) | 32, 33 | 2 |
| Seleção S0-S3 (compartilhados) | 25, 26, 27, 14 | 4 |
| Enable MUX 1 | 12 | 1 |
| Enable MUX 2 | 13 | 1 |
| **Total** | | **8 pinos** |

**Custo estimado:** ~R$ 15 por multiplexador (R$ 30 total)

**Vantagem:** 1 ESP32 controla todas as 21 vagas

### Opção B: Múltiplos ESP32

- Usar **4 ESP32** (cada um com ~5-6 sensores nos pinos ADC1)
- Todos publicam no mesmo tópico MQTT `estacionamento/vagas`
- O backend já está preparado para receber de múltiplas fontes

**Custo estimado:** ~R$ 40 por ESP32 (R$ 160 total)

**Vantagem:** Mais simples de programar, sem necessidade de multiplexador

**Desvantagem:** Mais caro, mais pontos de falha, cada um precisa de alimentação

### Opção C: Sensores Digitais (Melhor longo prazo)

Trocar LDR (analógico) por sensores digitais:
- **HC-SR04** (ultrassônico) — detecta presença por distância
- **VL53L0X** (ToF laser) — mais preciso, I2C (até 127 no mesmo barramento)

**Vantagem:** Sensores digitais não dependem de ADC. Qualquer GPIO funciona.

**Desvantagem:** Custo maior por sensor, mudança no hardware do protótipo

---

## PRÓXIMOS PASSOS

1. **Decidir** qual solução de hardware usar (A, B ou C)
2. **Remapear** o array `pinSensores` para os pinos corretos
3. **Adicionar debounce** na leitura dos sensores
4. **Adicionar watchdog timer** para auto-recuperação
5. **Testar** a leitura analógica com o novo mapeamento antes de integrar com MQTT
6. **Validar** que os valores de `analogRead()` estão coerentes (LDR coberto vs descoberto)

> **Importante:** O restante do sistema (Backend, Frontend, MQTT, Socket.IO) está 100% funcional.
> O problema é exclusivamente na camada de hardware/firmware.
