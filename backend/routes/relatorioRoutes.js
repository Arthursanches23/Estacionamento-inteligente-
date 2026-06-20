const express = require('express');
const router = express.Router();
const {
    estatisticasDashboard,
    historicoEventos,
    rankingVagas,
    analiseDiasSemana,
    curvaDeDemanda,
    faixasPermanencia,
    exportarDemandaCSV,
    exportarSaudeCSV,
    exportarPermanenciaCSV,
    exportarRelatorioExcel
} = require('../controllers/relatorioController');

// --- ROTAS DE DADOS (JSON para Gráficos e Dashboards) ---

// Resumo rápido para os cards do topo (Total, Livres, Ocupadas)
router.get('/estatisticas', estatisticasDashboard);

// Histórico de transações para a tabela da Guarita
router.get('/historico', historicoEventos);

// RELATÓRIO 1: Picos de Entrada/Saída e Movimentação Semanal
router.get('/demanda', curvaDeDemanda);

// RELATÓRIO 2: Ranking de Uso e Saúde dos Sensores
router.get('/ranking', rankingVagas);

// RELATÓRIO 2B: Análise por Dia da Semana (últimos 30 dias)
router.get('/analise-dias-semana', analiseDiasSemana);

// RELATÓRIO 3: Faixas de Tempo, Ticket Médio e Evasão
router.get('/permanencia', faixasPermanencia);


// --- ROTAS DE EXPORTAÇÃO (Download de arquivos para o Excel) ---

router.get('/exportar/demanda', exportarDemandaCSV);
router.get('/exportar/saude', exportarSaudeCSV);
router.get('/exportar/permanencia', exportarPermanenciaCSV);

// EXPORTACAO COMPLETA EM EXCEL (.xlsx)
router.get('/exportar/excel', exportarRelatorioExcel);

module.exports = router;