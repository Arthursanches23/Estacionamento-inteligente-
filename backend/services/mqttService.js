const mqtt = require('mqtt');
const prisma = require('../prisma/client');

function iniciarMQTT(io) {
    // Conecta ao Mosquitto do Docker
    const cliente = mqtt.connect('mqtt://localhost:1883');

    cliente.on('connect', () => {
        console.log('📡 Conectado ao Broker MQTT com sucesso!');
        cliente.subscribe('estacionamento/vagas');
    });

    cliente.on('error', (erro) => {
        console.error('❌ Erro na conexão MQTT:', erro.message);
    });

    cliente.on('offline', () => {
        console.warn('⚠️ MQTT offline - tentando reconectar...');
    });

    cliente.on('reconnect', () => {
        console.log('🔄 Reconectando ao Broker MQTT...');
    });

    cliente.on('message', async (topico, mensagem) => {
        try {
            const dados = JSON.parse(mensagem.toString());
            
            // 1. Atualiza o status atual da vaga no mapa
            const vaga = await prisma.vaga.upsert({
                where: { numero: dados.numero },
                update: { ocupada: dados.ocupada },
                create: { numero: dados.numero, ocupada: dados.ocupada }
            });

            // Grita para o Front-end que a cor desta vaga mudou
            io.emit('vagaAtualizada', { 
                numero: vaga.numero, 
                ocupada: vaga.ocupada 
            });

            // Pega a hora exata formatada para o Log (ex: "14:30:15")
            const horaFormatada = new Date().toLocaleTimeString('pt-BR');

            // 2. Lógica Financeira, de Relógios e LOG AO VIVO
            if (dados.ocupada) {
                // Carro ENTROU
                await prisma.eventoVaga.create({
                    data: { vagaId: vaga.id }
                });
                
                const msgLog = `[${horaFormatada}] 🚗 Entrada registrada na Vaga ${dados.numero}`;
                console.log(msgLog);
                
                // MÁGICA DO LOG: Envia o texto para a tela da Guarita
                io.emit('novoLog', { texto: msgLog, tipo: 'entrada' });

            } else {
                // Carro SAIU
                const eventoAberto = await prisma.eventoVaga.findFirst({
                    where: { vagaId: vaga.id, horaSaida: null },
                    orderBy: { horaEntrada: 'desc' }
                });

                if (eventoAberto) {
                    const horaSaida = new Date();
                    const diffMinutos = Math.floor((horaSaida - eventoAberto.horaEntrada) / 60000);
                    const config = await prisma.configuracao.findUnique({ where: { id: 1 } });
                    
                    let valorCalculado = 0;

                    if (config && diffMinutos > config.tempoToleranciaMinutos) {
                        valorCalculado = (diffMinutos / 60) * config.precoHora;
                    }

                    await prisma.eventoVaga.update({
                        where: { id: eventoAberto.id },
                        data: {
                            horaSaida: horaSaida,
                            tempoTotalMinutos: diffMinutos,
                            valorCobrado: parseFloat(valorCalculado.toFixed(2)) 
                        }
                    });
                    
                    const valorFormatado = valorCalculado.toFixed(2).replace('.', ',');
                    const msgLog = `[${horaFormatada}] 💨 Saída da Vaga ${dados.numero} | Tempo: ${diffMinutos} min | Cobrado: R$ ${valorFormatado}`;
                    console.log(msgLog);
                    
                    // MÁGICA DO LOG: Envia o texto para a tela da Guarita
                    io.emit('novoLog', { texto: msgLog, tipo: 'saida' });
                }
            }
        } catch (erro) {
            console.error('❌ Erro ao processar mensagem MQTT:', erro);
        }
    });
}

module.exports = { iniciarMQTT };