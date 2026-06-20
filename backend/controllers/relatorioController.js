const prisma = require('../prisma/client');
const { parse } = require('json2csv');
const ExcelJS = require('exceljs');

// 1. Dashboard com "Acessos Hoje"
async function estatisticasDashboard(req, res) {
    try {
        const totalVagas = await prisma.vaga.count();
        const ocupadas = await prisma.vaga.count({ where: { ocupada: true } });
        const livres = totalVagas - ocupadas;

        // Calcula quantos carros entraram HOJE (desde a meia-noite)
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const acessosHoje = await prisma.eventoVaga.count({
            where: { horaEntrada: { gte: hoje } }
        });

        res.json({ total: totalVagas, livres, ocupadas, acessosHoje });
    } catch (erro) {
        res.status(500).json({ erro: "Erro ao buscar estatísticas." });
    }
}

// 2. Histórico (Mantido, mas pronto para o Front-end formatar bonito)
async function historicoEventos(req, res) {
    try {
        const eventos = await prisma.eventoVaga.findMany({
            include: { vaga: true },
            orderBy: { horaEntrada: 'desc' },
            take: 100 
        });

        const dadosFormatados = eventos.map(evento => ({
            vaga: `Vaga ${evento.vaga.numero.toString().padStart(2, '0')}`,
            entrada: evento.horaEntrada,
            saida: evento.horaSaida || "Estacionado",
            tempoOcupado: evento.tempoTotalMinutos !== null ? `${evento.tempoTotalMinutos} min` : "Rodando..."
        }));

        res.json(dadosFormatados);
    } catch (erro) {
        res.status(500).json({ erro: "Erro ao buscar histórico." });
    }
}

// 3. Relatório 2 - Saúde das Vagas e Diagnóstico de Sensores
async function rankingVagas(req, res) {
    try {
        const agora = new Date();
        const vagas = await prisma.vaga.findMany({
            include: {
                historico: { // <--- Alterado de 'eventos' para 'historico'
                    orderBy: { horaEntrada: 'desc' },
                    take: 1
                }
            },
            orderBy: { numero: 'asc' }
        });

        const estatisticasUso = await prisma.eventoVaga.groupBy({
            by: ['vagaId'],
            _count: { vagaId: true },
            _sum: { tempoTotalMinutos: true }
        });

        const relatorioSaude = vagas.map(v => {
            const stats = estatisticasUso.find(s => s.vagaId === v.id);
            // Aqui também alteramos para v.historico
            const ultimoEvento = v.historico && v.historico[0]; 
            
            let horasInativa = 0;
            let ultimaAtividade = "Nunca usada";

            if (ultimoEvento && ultimoEvento.horaSaida) {
                const diffMs = agora - new Date(ultimoEvento.horaSaida);
                horasInativa = Math.floor(diffMs / (1000 * 60 * 60));
                ultimaAtividade = new Date(ultimoEvento.horaSaida).toLocaleString('pt-BR');
            } else if (ultimoEvento && !ultimoEvento.horaSaida) {
                ultimaAtividade = "Atualmente Ocupada";
            }

            const totalUsos = stats ? stats._count.vagaId : 0;

            let statusSaude = "✅ Operacional";
            if (totalUsos === 0) statusSaude = "❌ Sem Uso (Verificar Sensor)";
            else if (horasInativa > 48 && !v.ocupada) statusSaude = "⚠️ Inativa há > 48h";

            return {
                vaga: `Vaga ${v.numero.toString().padStart(2, '0')}`,
                totalUsos,
                tempoAcumuladoMinutos: (stats && stats._sum.tempoTotalMinutos) || 0,
                ultimaAtividade,
                horasInativa: `${horasInativa}h`,
                statusSaude
            };
        });

        res.json(relatorioSaude.sort((a, b) => b.totalUsos - a.totalUsos));
    } catch (erro) {
        console.error("ERRO DETALHADO NO SERVIDOR:", erro);
        res.status(500).json({ erro: "Erro ao gerar diagnóstico de saúde." });
    }
}

// 4. NOVO: Análise por Dia da Semana (Os últimos 30 dias)
async function analiseDiasSemana(req, res) {
    try {
        // Pega os eventos dos últimos 30 dias que já foram concluídos
        const trintaDiasAtras = new Date();
        trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30);

        const eventos = await prisma.eventoVaga.findMany({
            where: {
                horaSaida: { not: null },
                horaEntrada: { gte: trintaDiasAtras }
            }
        });

        const dias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
        const stats = {};
        dias.forEach(d => stats[d] = { rotatividade: 0, tempoTotal: 0 });

        // Separa cada evento na sua "caixinha" do dia da semana correspondente
        eventos.forEach(ev => {
            const diaNome = dias[ev.horaEntrada.getDay()];
            stats[diaNome].rotatividade += 1;
            stats[diaNome].tempoTotal += ev.tempoTotalMinutos || 0;
        });

        // Formata para o Front-end gerar gráficos
        const resultado = dias.map(dia => ({
            dia: dia,
            rotatividade: stats[dia].rotatividade,
            tempoMedio: stats[dia].rotatividade > 0 
                ? Math.round(stats[dia].tempoTotal / stats[dia].rotatividade) 
                : 0
        }));

        res.json(resultado);
    } catch (erro) {
        res.status(500).json({ erro: "Erro ao analisar dias da semana." });
    }
}

// 7. Relatório 1 - Curva de Demanda (Entradas, Saídas e Dias da Semana)
async function curvaDeDemanda(req, res) {
    try {
        // Buscamos todos os eventos para processar os horários e datas
        const eventos = await prisma.eventoVaga.findMany();

        // Inicializamos os contadores de 24h
        const picosEntrada = Array(24).fill(0);
        const picosSaida = Array(24).fill(0);

        // Inicializamos o contador semanal (0 = Domingo, 1 = Segunda...)
        const diasSemana = Array(7).fill(0);
        const nomesDias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

        eventos.forEach(ev => {
            // 1. Processa Entradas (pela hora)
            const horaEntrada = ev.horaEntrada.getHours();
            picosEntrada[horaEntrada]++;

            // 2. Processa Dias da Semana (pela data de entrada)
            const diaDaSemana = ev.horaEntrada.getDay();
            diasSemana[diaDaSemana]++;

            // 3. Processa Saídas (pela hora, se o carro já tiver saído)
            if (ev.horaSaida) {
                const horaSaida = ev.horaSaida.getHours();
                picosSaida[horaSaida]++;
            }
        });

        // Formatamos os dados para o Front-end facilitar a criação de gráficos
        const fluxoHorario = [];
        for (let i = 0; i < 24; i++) {
            fluxoHorario.push({
                hora: `${i.toString().padStart(2, '0')}h`,
                entradas: picosEntrada[i],
                saidas: picosSaida[i]
            });
        }

        const distribuicaoSemanal = nomesDias.map((nome, index) => ({
            dia: nome,
            totalMovimentacoes: diasSemana[index]
        }));

        res.json({
            fluxoHorario, // Perfeito para gráfico de linhas cruzadas
            distribuicaoSemanal // Perfeito para gráfico de barras
        });

    } catch (erro) {
        console.error("Erro na Curva de Demanda:", erro);
        res.status(500).json({ erro: "Erro ao gerar o relatório de demanda detalhado." });
    }
}

// 8. Relatório 3 - Faixas de Permanência e Inteligência Financeira
async function faixasPermanencia(req, res) {
    try {
        const eventos = await prisma.eventoVaga.findMany({
            where: { horaSaida: { not: null } }
        });

        const config = await prisma.configuracao.findUnique({ where: { id: 1 } });
        const precoBase = config ? config.precoHora : 0;

        const totalVeiculos = eventos.length;
        if (totalVeiculos === 0) return res.json({ mensagem: "Sem dados suficientes." });

        let curta = 0, media = 0, longa = 0;
        let evasoes = 0;
        let faturamentoTotal = 0;
        let custoEvasaoEstimado = 0;
        
        // Array para saber qual hora de ENTRADA gera mais dinheiro
        const faturamentoPorHoraEntrada = Array(24).fill(0);

        eventos.forEach(ev => {
            const tempo = ev.tempoTotalMinutos;
            const horaEntrada = ev.horaEntrada.getHours();
            
            // 1. Classificação por tempo
            if (tempo < 60) curta++;
            else if (tempo <= 180) media++;
            else longa++;

            // 2. Análise Financeira
            if (ev.valorCobrado === 0) {
                evasoes++;
                // Simula perda: se não houvesse tolerância, pagaria pelo menos 1h
                custoEvasaoEstimado += precoBase;
            } else {
                faturamentoTotal += ev.valorCobrado;
                faturamentoPorHoraEntrada[horaEntrada] += ev.valorCobrado;
            }
        });

        const veiculosPagos = totalVeiculos - evasoes;
        const ticketMedio = veiculosPagos > 0 ? (faturamentoTotal / veiculosPagos) : 0;

        res.json({
            metricasGerais: {
                totalVeiculos,
                ticketMedio: `R$ ${ticketMedio.toFixed(2)}`,
                faturamentoTotal: `R$ ${faturamentoTotal.toFixed(2)}`,
                perdaEstimadaTolerancia: `R$ ${custoEvasaoEstimado.toFixed(2)}`
            },
            distribuicaoTempo: { curta, media, longa },
            analiseRentabilidade: faturamentoPorHoraEntrada.map((valor, hora) => ({
                hora: `${hora.toString().padStart(2, '0')}h`,
                valorGerado: `R$ ${valor.toFixed(2)}`
            }))
        });

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao gerar análise financeira." });
    }
}

// EXPORTAR RELATÓRIO 1: Curva de Demanda (CSV)
async function exportarDemandaCSV(req, res) {
    try {
        const eventos = await prisma.eventoVaga.findMany();
        const picosEntrada = Array(24).fill(0);
        const picosSaida = Array(24).fill(0);

        eventos.forEach(ev => {
            picosEntrada[ev.horaEntrada.getHours()]++;
            if (ev.horaSaida) picosSaida[ev.horaSaida.getHours()]++;
        });

        const dados = [];
        for (let i = 0; i < 24; i++) {
            dados.push({
                'Horário': `${i.toString().padStart(2, '0')}:00`,
                'Entradas (Veículos)': picosEntrada[i],
                'Saídas (Veículos)': picosSaida[i],
                'Fluxo Líquido': picosEntrada[i] - picosSaida[i]
            });
        }

        const csv = parse(dados, { delimiter: ';' });
        res.attachment('relatorio_01_demanda_fluxo.csv');
        return res.send('\uFEFF' + csv);
    } catch (e) { 
        res.status(500).json({ erro: "Erro ao exportar CSV" }); 
    }
}

// EXPORTAR RELATÓRIO 2: Saúde das Vagas (CSV)
async function exportarSaudeCSV(req, res) {
    try {
        const agora = new Date();
        const vagas = await prisma.vaga.findMany({
            include: { 
                historico: { 
                    orderBy: { horaEntrada: 'desc' }, // <-- CORRIGIDO PARA HORA DE ENTRADA
                    take: 1 
                } 
            },
            orderBy: { numero: 'asc' } // Garante que o Excel fique na ordem Vaga 1, Vaga 2...
        });

        const dados = vagas.map(v => {
            const ultimo = v.historico && v.historico[0];
            
            let horas = 'N/A';
            let textoUltimaAtividade = 'Sem registros';
            let diagnostico = 'OK';

            // Verifica se tem evento e se o carro já saiu
            if (ultimo && ultimo.horaSaida) {
                horas = Math.floor((agora - new Date(ultimo.horaSaida)) / 3600000);
                textoUltimaAtividade = new Date(ultimo.horaSaida).toLocaleString('pt-BR');
                
                if (horas > 48 && !v.ocupada) {
                    diagnostico = 'NECESSITA INSPEÇÃO';
                }
            } 
            // Verifica se tem evento, mas o carro AINDA ESTÁ LÁ (horaSaida nula)
            else if (ultimo && !ultimo.horaSaida) {
                textoUltimaAtividade = 'Atualmente Ocupada';
                horas = 0;
            } 
            // Se não caiu em nenhum, é porque nunca foi usada
            else {
                diagnostico = 'NECESSITA INSPEÇÃO (Nunca Usada)';
            }
            
            return {
                'Identificação': `Vaga ${v.numero.toString().padStart(2, '0')}`,
                'Status Atual': v.ocupada ? 'OCUPADA' : 'LIVRE',
                'Última Atividade': textoUltimaAtividade,
                'Horas de Inatividade': horas,
                'Diagnóstico': diagnostico
            };
        });

        const csv = parse(dados, { delimiter: ';' });
        res.attachment('relatorio_02_diagnostico_sensores.csv');
        return res.send('\uFEFF' + csv);
    } catch (e) {
        console.error(e);
        res.status(500).send("Erro ao exportar diagnóstico.");
    }
}

// EXPORTAR RELATÓRIO 3: Permanência e Evasão (CSV)
async function exportarPermanenciaCSV(req, res) {
    try {
        const eventos = await prisma.eventoVaga.findMany({ where: { horaSaida: { not: null } } });
        const config = await prisma.configuracao.findUnique({ where: { id: 1 } });
        const precoBase = config ? config.precoHora : 0;

        let curta = 0, media = 0, longa = 0, evasoes = 0, totalR$ = 0;

        eventos.forEach(ev => {
            if (ev.tempoTotalMinutos < 60) curta++;
            else if (ev.tempoTotalMinutos <= 180) media++;
            else longa++;
            
            if (ev.valorCobrado === 0) evasoes++;
            else totalR$ += ev.valorCobrado;
        });

        const ticketMedio = (totalR$ / (eventos.length - evasoes || 1)).toFixed(2);
        const perdaEvasao = (evasoes * precoBase).toFixed(2);

        const dados = [
            { 'Indicador': 'Faturamento Bruto', 'Valor': `R$ ${totalR$.toFixed(2)}` },
            { 'Indicador': 'Ticket Médio (Veículos Pagos)', 'Valor': `R$ ${ticketMedio}` },
            { 'Indicador': 'Custo de Evasão (Tolerância)', 'Valor': `R$ ${perdaEvasao}` },
            { 'Indicador': 'Veículos Totais', 'Valor': eventos.length },
            { 'Indicador': 'Saídas em Tolerância', 'Valor': evasoes },
            { 'Indicador': 'Permanência Curta', 'Valor': curta },
            { 'Indicador': 'Permanência Média', 'Valor': media },
            { 'Indicador': 'Permanência Longa', 'Valor': longa }
        ];

        const csv = parse(dados, { delimiter: ';' });
        res.attachment('relatorio_03_financeiro_analitico.csv');
        return res.send('\uFEFF' + csv);
    } catch (e) {
        res.status(500).send("Erro na exportação financeira.");
    }
}

// EXPORTAR RELATORIO COMPLETO EM EXCEL (.xlsx)
async function exportarRelatorioExcel(req, res) {
    try {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Estacionamento Inteligente UCL';
        workbook.created = new Date();

        // Estilo padrao para cabecalhos
        const estiloCabecalho = {
            font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 },
            fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF002855' } },
            alignment: { horizontal: 'center', vertical: 'middle' },
            border: {
                top: { style: 'thin' },
                bottom: { style: 'thin' },
                left: { style: 'thin' },
                right: { style: 'thin' }
            }
        };

        const estiloCelula = {
            border: {
                top: { style: 'thin', color: { argb: 'FFD0D0D0' } },
                bottom: { style: 'thin', color: { argb: 'FFD0D0D0' } },
                left: { style: 'thin', color: { argb: 'FFD0D0D0' } },
                right: { style: 'thin', color: { argb: 'FFD0D0D0' } }
            },
            alignment: { vertical: 'middle' }
        };

        function aplicarEstiloCabecalho(sheet) {
            sheet.getRow(1).eachCell(function(cell) {
                cell.font = estiloCabecalho.font;
                cell.fill = estiloCabecalho.fill;
                cell.alignment = estiloCabecalho.alignment;
                cell.border = estiloCabecalho.border;
            });
            sheet.getRow(1).height = 28;
        }

        function aplicarEstiloCelulas(sheet) {
            sheet.eachRow(function(row, num) {
                if (num === 1) return;
                row.eachCell(function(cell) {
                    cell.border = estiloCelula.border;
                    cell.alignment = estiloCelula.alignment;
                });
                if (num % 2 === 0) {
                    row.eachCell(function(cell) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F7FB' } };
                    });
                }
            });
        }

        // ============================
        // ABA 1: Resumo Geral
        // ============================
        const totalVagas = await prisma.vaga.count();
        const ocupadas = await prisma.vaga.count({ where: { ocupada: true } });
        const livres = totalVagas - ocupadas;
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const acessosHoje = await prisma.eventoVaga.count({ where: { horaEntrada: { gte: hoje } } });
        const config = await prisma.configuracao.findUnique({ where: { id: 1 } });

        const wsResumo = workbook.addWorksheet('Resumo Geral');
        wsResumo.columns = [
            { header: 'Indicador', key: 'indicador', width: 30 },
            { header: 'Valor', key: 'valor', width: 20 }
        ];
        wsResumo.addRow({ indicador: 'Total de Vagas', valor: totalVagas });
        wsResumo.addRow({ indicador: 'Vagas Livres', valor: livres });
        wsResumo.addRow({ indicador: 'Vagas Ocupadas', valor: ocupadas });
        wsResumo.addRow({ indicador: 'Lotacao (%)', valor: Math.round((ocupadas / totalVagas) * 100) + '%' });
        wsResumo.addRow({ indicador: 'Acessos Hoje', valor: acessosHoje });
        wsResumo.addRow({ indicador: 'Preco por Hora', valor: config ? 'R$ ' + config.precoHora.toFixed(2) : 'N/A' });
        wsResumo.addRow({ indicador: 'Tolerancia (min)', valor: config ? config.tempoToleranciaMinutos : 'N/A' });
        wsResumo.addRow({ indicador: 'Data do Relatorio', valor: new Date().toLocaleString('pt-BR') });
        aplicarEstiloCabecalho(wsResumo);
        aplicarEstiloCelulas(wsResumo);

        // ============================
        // ABA 2: Status das Vagas
        // ============================
        const vagas = await prisma.vaga.findMany({ orderBy: { numero: 'asc' } });

        const wsVagas = workbook.addWorksheet('Status das Vagas');
        wsVagas.columns = [
            { header: 'Vaga', key: 'vaga', width: 12 },
            { header: 'Status', key: 'status', width: 14 },
            { header: 'Ultima Atualizacao', key: 'atualizado', width: 22 }
        ];
        vagas.forEach(function(v) {
            wsVagas.addRow({
                vaga: 'Vaga ' + v.numero.toString().padStart(2, '0'),
                status: v.ocupada ? 'OCUPADA' : 'LIVRE',
                atualizado: new Date(v.atualizadoEm).toLocaleString('pt-BR')
            });
        });
        aplicarEstiloCabecalho(wsVagas);
        aplicarEstiloCelulas(wsVagas);

        // ============================
        // ABA 3: Historico de Transacoes
        // ============================
        const eventos = await prisma.eventoVaga.findMany({
            include: { vaga: true },
            orderBy: { horaEntrada: 'desc' },
            take: 500
        });

        const wsHist = workbook.addWorksheet('Historico Transacoes');
        wsHist.columns = [
            { header: 'Vaga', key: 'vaga', width: 12 },
            { header: 'Entrada', key: 'entrada', width: 20 },
            { header: 'Saida', key: 'saida', width: 20 },
            { header: 'Tempo (min)', key: 'tempo', width: 14 },
            { header: 'Valor Cobrado', key: 'valor', width: 16 }
        ];
        eventos.forEach(function(ev) {
            wsHist.addRow({
                vaga: 'Vaga ' + ev.vaga.numero.toString().padStart(2, '0'),
                entrada: new Date(ev.horaEntrada).toLocaleString('pt-BR'),
                saida: ev.horaSaida ? new Date(ev.horaSaida).toLocaleString('pt-BR') : 'Estacionado',
                tempo: ev.tempoTotalMinutos !== null ? ev.tempoTotalMinutos : 'Em curso',
                valor: ev.valorCobrado !== null ? 'R$ ' + ev.valorCobrado.toFixed(2) : '-'
            });
        });
        aplicarEstiloCabecalho(wsHist);
        aplicarEstiloCelulas(wsHist);

        // ============================
        // ABA 4: Saude dos Sensores
        // ============================
        const agora = new Date();
        const vagasSaude = await prisma.vaga.findMany({
            include: {
                historico: { orderBy: { horaEntrada: 'desc' }, take: 1 }
            },
            orderBy: { numero: 'asc' }
        });

        const estatisticasUso = await prisma.eventoVaga.groupBy({
            by: ['vagaId'],
            _count: { vagaId: true },
            _sum: { tempoTotalMinutos: true }
        });

        const wsSaude = workbook.addWorksheet('Saude Sensores');
        wsSaude.columns = [
            { header: 'Vaga', key: 'vaga', width: 12 },
            { header: 'Total de Usos', key: 'usos', width: 14 },
            { header: 'Tempo Acumulado (min)', key: 'tempoAcum', width: 22 },
            { header: 'Ultima Atividade', key: 'ultima', width: 22 },
            { header: 'Horas Inativa', key: 'inativa', width: 16 },
            { header: 'Diagnostico', key: 'diag', width: 24 }
        ];
        vagasSaude.forEach(function(v) {
            const stats = estatisticasUso.find(function(s) { return s.vagaId === v.id; });
            const ultimoEvento = v.historico && v.historico[0];
            let horasInativa = 0;
            let ultimaAtividade = 'Nunca usada';

            if (ultimoEvento && ultimoEvento.horaSaida) {
                const diffMs = agora - new Date(ultimoEvento.horaSaida);
                horasInativa = Math.floor(diffMs / (1000 * 60 * 60));
                ultimaAtividade = new Date(ultimoEvento.horaSaida).toLocaleString('pt-BR');
            } else if (ultimoEvento && !ultimoEvento.horaSaida) {
                ultimaAtividade = 'Atualmente Ocupada';
            }

            const totalUsos = stats ? stats._count.vagaId : 0;
            let diag = 'Operacional';
            if (totalUsos === 0) diag = 'Sem Uso (Verificar Sensor)';
            else if (horasInativa > 48 && !v.ocupada) diag = 'Inativa ha mais de 48h';

            wsSaude.addRow({
                vaga: 'Vaga ' + v.numero.toString().padStart(2, '0'),
                usos: totalUsos,
                tempoAcum: (stats && stats._sum.tempoTotalMinutos) || 0,
                ultima: ultimaAtividade,
                inativa: horasInativa + 'h',
                diag: diag
            });
        });
        aplicarEstiloCabecalho(wsSaude);
        aplicarEstiloCelulas(wsSaude);

        // ============================
        // ABA 5: Fluxo por Hora
        // ============================
        const todosEventos = await prisma.eventoVaga.findMany();
        const picosEntrada = Array(24).fill(0);
        const picosSaida = Array(24).fill(0);

        todosEventos.forEach(function(ev) {
            picosEntrada[ev.horaEntrada.getHours()]++;
            if (ev.horaSaida) picosSaida[ev.horaSaida.getHours()]++;
        });

        const wsFluxo = workbook.addWorksheet('Fluxo por Hora');
        wsFluxo.columns = [
            { header: 'Horario', key: 'hora', width: 12 },
            { header: 'Entradas', key: 'entradas', width: 12 },
            { header: 'Saidas', key: 'saidas', width: 12 },
            { header: 'Fluxo Liquido', key: 'fluxo', width: 14 }
        ];
        for (let i = 0; i < 24; i++) {
            wsFluxo.addRow({
                hora: i.toString().padStart(2, '0') + ':00',
                entradas: picosEntrada[i],
                saidas: picosSaida[i],
                fluxo: picosEntrada[i] - picosSaida[i]
            });
        }
        aplicarEstiloCabecalho(wsFluxo);
        aplicarEstiloCelulas(wsFluxo);

        // ============================
        // ABA 6: Movimentacao Semanal
        // ============================
        const diasSemana = Array(7).fill(0);
        const nomesDias = ['Domingo', 'Segunda', 'Terca', 'Quarta', 'Quinta', 'Sexta', 'Sabado'];
        todosEventos.forEach(function(ev) {
            diasSemana[ev.horaEntrada.getDay()]++;
        });

        const wsSemana = workbook.addWorksheet('Movimentacao Semanal');
        wsSemana.columns = [
            { header: 'Dia da Semana', key: 'dia', width: 18 },
            { header: 'Total Movimentacoes', key: 'total', width: 22 }
        ];
        nomesDias.forEach(function(nome, idx) {
            wsSemana.addRow({ dia: nome, total: diasSemana[idx] });
        });
        aplicarEstiloCabecalho(wsSemana);
        aplicarEstiloCelulas(wsSemana);

        // ============================
        // ABA 7: Analise Financeira
        // ============================
        const eventosFinalizados = await prisma.eventoVaga.findMany({ where: { horaSaida: { not: null } } });
        const precoBase = config ? config.precoHora : 0;
        let curta = 0, media = 0, longa = 0, evasoes = 0, faturamento = 0;

        eventosFinalizados.forEach(function(ev) {
            if (ev.tempoTotalMinutos < 60) curta++;
            else if (ev.tempoTotalMinutos <= 180) media++;
            else longa++;
            if (ev.valorCobrado === 0) evasoes++;
            else faturamento += ev.valorCobrado;
        });

        const veiculosPagos = eventosFinalizados.length - evasoes;
        const ticketMedio = veiculosPagos > 0 ? faturamento / veiculosPagos : 0;

        const wsFin = workbook.addWorksheet('Analise Financeira');
        wsFin.columns = [
            { header: 'Indicador', key: 'indicador', width: 32 },
            { header: 'Valor', key: 'valor', width: 20 }
        ];
        wsFin.addRow({ indicador: 'Total de Veiculos Atendidos', valor: eventosFinalizados.length });
        wsFin.addRow({ indicador: 'Faturamento Bruto', valor: 'R$ ' + faturamento.toFixed(2) });
        wsFin.addRow({ indicador: 'Ticket Medio', valor: 'R$ ' + ticketMedio.toFixed(2) });
        wsFin.addRow({ indicador: 'Saidas em Tolerancia (Evasao)', valor: evasoes });
        wsFin.addRow({ indicador: 'Perda Estimada (Tolerancia)', valor: 'R$ ' + (evasoes * precoBase).toFixed(2) });
        wsFin.addRow({ indicador: 'Permanencia Curta (< 1h)', valor: curta });
        wsFin.addRow({ indicador: 'Permanencia Media (1-3h)', valor: media });
        wsFin.addRow({ indicador: 'Permanencia Longa (> 3h)', valor: longa });
        aplicarEstiloCabecalho(wsFin);
        aplicarEstiloCelulas(wsFin);

        // ============================
        // ENVIAR ARQUIVO
        // ============================
        const dataArquivo = new Date().toISOString().slice(0, 10);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=relatorio_estacionamento_' + dataArquivo + '.xlsx');

        await workbook.xlsx.write(res);
        res.end();

    } catch (erro) {
        console.error('Erro ao exportar Excel:', erro);
        res.status(500).json({ erro: 'Erro ao gerar relatorio Excel.' });
    }
}

module.exports = {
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
};