require('dotenv').config();

const app = require('./app');
const http = require('http'); // Módulo nativo do Node
const { Server } = require('socket.io'); // A nova biblioteca
const { iniciarMQTT } = require('./services/mqttService');

const PORTA = process.env.PORT || 3000;

// Cria o servidor HTTP que vai gerir tanto o Express como o WebSocket
const servidorHttp = http.createServer(app);

// Inicia o WebSocket acoplado ao servidor HTTP
const io = new Server(servidorHttp, {
    cors: { origin: '*' } // Permite que qualquer página HTML se conecte
});

// Apenas para sabermos quando a página (Front-end) se ligou ao "tubo"
io.on('connection', (socket) => {
    console.log('🌐 Um novo cliente Front-end ligou-se ao WebSocket!');
});

// Iniciamos o servidorHttp (e já não o app diretamente)
servidorHttp.listen(PORTA, () => {
    console.log(`🚀 Servidor a correr na porta ${PORTA}`);
    // Passamos o "microfone" do WebSocket para o serviço MQTT usar
    iniciarMQTT(io);
});