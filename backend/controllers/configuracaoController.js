const prisma = require('../prisma/client');

// Busca a configuração atual (Preço e Tolerância)
async function getConfiguracao(req, res) {
    try {
        // Como só teremos 1 estacionamento, buscamos sempre o ID 1
        const config = await prisma.configuracao.findUnique({
            where: { id: 1 }
        });

        if (!config) {
            return res.status(404).json({ erro: "Configuração não encontrada." });
        }

        res.json(config);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao buscar configurações." });
    }
}

// Atualiza a configuração (Quando o dono muda o preço na tela)
async function updateConfiguracao(req, res) {
    try {
        const { precoHora, tempoToleranciaMinutos } = req.body;

        const configAtualizada = await prisma.configuracao.upsert({
            where: { id: 1 },
            update: {
                precoHora: parseFloat(precoHora),
                tempoToleranciaMinutos: parseInt(tempoToleranciaMinutos)
            },
            create: {
                id: 1,
                precoHora: parseFloat(precoHora),
                tempoToleranciaMinutos: parseInt(tempoToleranciaMinutos)
            }
        });

        res.json({ 
            mensagem: "Configurações atualizadas com sucesso!", 
            configuracao: configAtualizada 
        });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao atualizar configurações." });
    }
}

module.exports = { getConfiguracao, updateConfiguracao };