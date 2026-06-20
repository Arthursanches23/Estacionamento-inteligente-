const mqtt = require('mqtt');

// Conecta no Mosquitto do seu Docker
const cliente = mqtt.connect('mqtt://localhost:1883');

cliente.on('connect', () => {
    console.log('🤖 Simulador conectado ao MQTT!');

    // Vai da vaga 1 até a 21
    for (let i = 1; i <= 21; i++) {
        const pacoteESP32 = {
            numero: i,
            ocupada: false // Mude para true se quiser ocupar todas
        };

        // Publica a mensagem
        cliente.publish('estacionamento/vagas', JSON.stringify(pacoteESP32), () => {
            console.log(`📤 Pacote enviado: Vaga ${i}`);
        });
    }

    // Espera 1 segundo (1000 milissegundos) para garantir que todas as mensagens 
    // viajaram pela rede, e só então desliga o simulador
    setTimeout(() => {
        console.log('🔌 Desconectando simulador...');
        cliente.end();
    }, 1000);
});