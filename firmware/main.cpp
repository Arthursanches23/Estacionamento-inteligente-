#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>

#define INTERVALO_LEITURA 200   // Tempo entre as leituras - 200ms

// =========================================
// CONFIGURAÇÃO WiFi e MQTT
// =========================================
const char* ssid = "SEU_SSID";              // Alterar para seu WiFi
const char* password = "SUA_SENHA";         // Alterar para sua senha
const char* mqtt_server = "192.168.1.100";  // Alterar para IP do Backend
const int mqtt_port = 1883;
const char* mqtt_topic = "estacionamento/vagas";

WiFiClient espClient;
PubSubClient client(espClient);

// =========================================
// Classe principal
class Vaga {

  public:

    int pin;        // Pino do sensor IR
    bool ocupada;

    Vaga(int p) {
      pin = p;
      ocupada = false;
    }

    void iniciar() {
      // Sensor IR digital: INPUT_PULLUP para módulos com saída ativa em LOW
      pinMode(pin, INPUT_PULLUP);
    }

    bool lerSensor() {
      // LOW = obstáculo detectado = vaga OCUPADA
      // HIGH = sem obstáculo = vaga LIVRE
      // Se o seu módulo tiver lógica invertida, troque por: return digitalRead(pin) == HIGH;
      return digitalRead(pin) == LOW;
    }

    // Atualiza o status e retorna true se houve mudança
    bool atualStatus() {
      bool novoStatus = lerSensor();
      bool mudou = (novoStatus != ocupada);
      ocupada = novoStatus;
      return mudou;
    }
};


// Pinos dos sensores IR organizados por número de vaga (índice 0 = vaga 1)
// Vaga  1 → sensor 19 | Vaga  2 → sensor  1 | Vaga  3 → sensor  2
// Vaga  4 → sensor 12 | Vaga  5 → sensor 11 | Vaga  6 → sensor 10
// Vaga  7 → sensor 14 | Vaga  8 → sensor 13 | Vaga  9 → sensor 16
// Vaga 10 → sensor 15 | Vaga 11 → sensor 17 | Vaga 12 → sensor 18
// Vaga 13 → sensor  9 | Vaga 14 → sensor  8 | Vaga 15 → sensor  7
// Vaga 16 → sensor  6 | Vaga 17 → sensor  5 | Vaga 18 → sensor 20
// Vaga 19 → sensor  4 | Vaga 20 → sensor 21 | Vaga 21 → sensor  3
int pinSensores[] = {
  19, 1, 2, 12, 11, 10, 14,
  13, 16, 15, 17, 18, 9,
  8, 7, 6, 5, 20, 4, 21, 3
};

// Calcula automaticamente a quantidade de vagas pelo array de pinos
const int NUM_VAGAS = sizeof(pinSensores) / sizeof(pinSensores[0]);

// Vetor de vagas
Vaga* vagas[21];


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
    Serial.println("WiFi conectado!");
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
      Serial.print(client.state());
      Serial.println(" Tentando novamente em 5 segundos...");
      delay(5000);
    }
  }
}

void publishStatus(int numero, bool ocupada) {
  // Formato JSON: {"numero": 5, "ocupada": true}
  String payload = "{\"numero\":" + String(numero) + ",\"ocupada\":" +
                   String(ocupada ? "true" : "false") + "}";

  client.publish(mqtt_topic, payload.c_str());
}

void setup() {
  Serial.begin(115200);
  Serial.println("Sistema de Estacionamento Inteligente - Sensor IR");

  for (int i = 0; i < NUM_VAGAS; i++) {
    vagas[i] = new Vaga(pinSensores[i]);
    vagas[i]->iniciar();
  }

  setup_wifi();
  client.setServer(mqtt_server, mqtt_port);
}


void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  bool mudanca = false;
  int livres = 0;
  int ocupadas = 0;

  for (int i = 0; i < NUM_VAGAS; i++) {
    if (vagas[i]->atualStatus()) {
      mudanca = true;
      int numero = i + 1;
      bool ocupada = vagas[i]->ocupada;

      Serial.print("Vaga ");
      Serial.print(numero);

      if (ocupada)
        Serial.println(" -> OCUPADA");
      else
        Serial.println(" -> LIVRE");

      publishStatus(numero, ocupada);
    }

    // Contagem feita no mesmo loop, sem percorrer o array novamente
    if (vagas[i]->ocupada) ocupadas++;
    else livres++;
  }

  if (mudanca) {
    Serial.print("Vagas livres: ");
    Serial.println(livres);
    Serial.print("Vagas ocupadas: ");
    Serial.println(ocupadas);
  }

  delay(INTERVALO_LEITURA);
}
