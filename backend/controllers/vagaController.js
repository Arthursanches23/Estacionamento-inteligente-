const prisma = require('../prisma/client');

async function listarVagas(req, res) {
    try {
        // Busca todas as vagas no banco, ordenadas pelo número (1, 2, 3...)
        const vagas = await prisma.vaga.findMany({
            orderBy: { numero: 'asc' }
        });
        
        res.json(vagas); // Devolve para o Front-end
    } catch (erro) {
        console.error("Erro ao buscar vagas:", erro);
        res.status(500).json({ erro: "Erro interno no servidor ao buscar vagas." });
    }
}

module.exports = { listarVagas };