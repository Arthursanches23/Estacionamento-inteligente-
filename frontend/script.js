// ============================================================
// CONFIGURAÇÃO DO BACKEND
// ============================================================
// Ajustar para o IP/porta onde o backend roda
// Exemplo: 'http://localhost:3000'
// Exemplo: 'http://192.168.1.100:3000'
const BACKEND_URL = 'http://localhost:3000';

// ============================================================
// CONEXÃO WEBSOCKET (Socket.IO) - TEMPO REAL
// ============================================================
// O backend emite o evento 'vagaAtualizada' sempre que um sensor
// detecta mudança. Isso é mais rápido que polling (requisições HTTP).

var socket = null;
var conectado = false;

function conectarWebSocket() {
    try {
        socket = io(BACKEND_URL);

        socket.on('connect', function() {
            conectado = true;
            console.log('WebSocket conectado ao backend!');

            // Busca estado inicial de todas as vagas via API REST
            carregarEstadoInicial();
        });

        // Evento principal: recebe atualização de uma vaga em tempo real
        socket.on('vagaAtualizada', function(dados) {
            // dados = { numero: 5, ocupada: true }
            atualizarVaga(dados.numero, dados.ocupada);
        });

        // Evento de log (para exibir no console)
        socket.on('novoLog', function(dados) {
            console.log(dados.texto);
        });

        socket.on('disconnect', function() {
            conectado = false;
            console.log('WebSocket desconectado. Tentando reconectar...');
        });

        socket.on('connect_error', function() {
            console.log('Erro ao conectar WebSocket. Backend offline?');
        });

    } catch (erro) {
        console.error('Erro ao iniciar WebSocket:', erro);
    }
}

// ============================================================
// CARGA INICIAL - Busca todas as vagas via API REST
// ============================================================
// Quando a página abre, busca o estado atual de todas as vagas
// Depois disso, as atualizações vêm pelo WebSocket em tempo real

async function carregarEstadoInicial() {
    try {
        var resposta = await fetch(BACKEND_URL + '/api/vagas');

        if (!resposta.ok) {
            throw new Error('Erro na requisição: ' + resposta.status);
        }

        var vagas = await resposta.json();

        // Atualiza cada vaga no mapa
        vagas.forEach(function(vaga) {
            atualizarVaga(vaga.numero, vaga.ocupada);
        });

    } catch (erro) {
        console.error('Erro ao carregar estado inicial:', erro);
    }
}

// ============================================================
// INICIALIZAÇÃO
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
    conectarWebSocket();
});
