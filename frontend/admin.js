// ============================================================
// CONFIGURACAO
// ============================================================
var BACKEND_URL = 'http://localhost:3000';

// ============================================================
// PROTECAO DE ACESSO
// ============================================================
if (sessionStorage.getItem('admin_auth') !== 'true') {
    window.location.href = 'index.html';
}

function sair() {
    sessionStorage.removeItem('admin_auth');
    window.location.href = 'index.html';
}

// ============================================================
// WEBSOCKET - TEMPO REAL
// ============================================================
var socket = io(BACKEND_URL);

socket.on('connect', function() {
    console.log('Admin WebSocket conectado');
});

// Atualiza cards e tabela de vagas quando uma vaga muda
socket.on('vagaAtualizada', function(dados) {
    carregarEstatisticas();
    carregarVagas();
});

// Log ao vivo
socket.on('novoLog', function(dados) {
    var container = document.getElementById('log-container');

    // Remove mensagem de "aguardando" se for a primeira
    var primeiro = container.querySelector('.log-item');
    if (primeiro && primeiro.textContent === 'Aguardando movimentacoes...') {
        container.innerHTML = '';
    }

    var item = document.createElement('div');
    item.className = 'log-item ' + (dados.tipo === 'entrada' ? 'log-entrada' : 'log-saida');
    item.textContent = dados.texto;

    // Insere no topo
    container.insertBefore(item, container.firstChild);

    // Limita a 50 logs
    while (container.children.length > 50) {
        container.removeChild(container.lastChild);
    }
});

// ============================================================
// CARREGAR DADOS
// ============================================================

// Estatisticas (cards)
function carregarEstatisticas() {
    fetch(BACKEND_URL + '/api/relatorios/estatisticas')
        .then(function(r) { return r.json(); })
        .then(function(d) {
            document.getElementById('stat-livres').textContent = d.livres;
            document.getElementById('stat-ocupadas').textContent = d.ocupadas;
            document.getElementById('stat-lotacao').textContent = d.total > 0 ? Math.round((d.ocupadas / d.total) * 100) + '%' : '0%';
            document.getElementById('stat-acessos').textContent = d.acessosHoje;
        })
        .catch(function(err) { console.error('Erro ao carregar estatisticas:', err); });
}

// Tabela de vagas
function carregarVagas() {
    fetch(BACKEND_URL + '/api/vagas')
        .then(function(r) { return r.json(); })
        .then(function(vagas) {
            var tbody = document.getElementById('tabela-vagas');
            tbody.innerHTML = '';

            vagas.forEach(function(v) {
                var tr = document.createElement('tr');
                var hora = new Date(v.atualizadoEm).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});

                tr.innerHTML =
                    '<td>Vaga ' + v.numero.toString().padStart(2, '0') + '</td>' +
                    '<td><span class="badge ' + (v.ocupada ? 'badge-ocupada' : 'badge-livre') + '">' +
                    (v.ocupada ? 'OCUPADA' : 'LIVRE') + '</span></td>' +
                    '<td>' + hora + '</td>';

                tbody.appendChild(tr);
            });
        })
        .catch(function(err) { console.error('Erro ao carregar vagas:', err); });
}

// Historico de transacoes
function carregarHistorico() {
    fetch(BACKEND_URL + '/api/relatorios/historico')
        .then(function(r) { return r.json(); })
        .then(function(eventos) {
            var tbody = document.getElementById('tabela-historico');
            tbody.innerHTML = '';

            if (eventos.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="color:rgba(255,255,255,0.3);">Nenhum registro ainda</td></tr>';
                return;
            }

            eventos.forEach(function(ev) {
                var tr = document.createElement('tr');
                var entrada = new Date(ev.entrada).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
                var saida = ev.saida === 'Estacionado' ? '<span class="badge badge-ocupada">Estacionado</span>' : new Date(ev.saida).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});

                tr.innerHTML =
                    '<td>' + ev.vaga + '</td>' +
                    '<td>' + entrada + '</td>' +
                    '<td>' + saida + '</td>' +
                    '<td>' + ev.tempoOcupado + '</td>';

                tbody.appendChild(tr);
            });
        })
        .catch(function(err) { console.error('Erro ao carregar historico:', err); });
}

// Saude dos sensores
function carregarSaude() {
    fetch(BACKEND_URL + '/api/relatorios/ranking')
        .then(function(r) { return r.json(); })
        .then(function(dados) {
            var tbody = document.getElementById('tabela-saude');
            tbody.innerHTML = '';

            dados.forEach(function(v) {
                var tr = document.createElement('tr');

                var badgeClass = 'badge-ok';
                var badgeTexto = 'OK';
                if (v.statusSaude.indexOf('Sem Uso') !== -1) {
                    badgeClass = 'badge-erro';
                    badgeTexto = 'SEM USO';
                } else if (v.statusSaude.indexOf('Inativa') !== -1) {
                    badgeClass = 'badge-alerta';
                    badgeTexto = 'INATIVA';
                }

                tr.innerHTML =
                    '<td>' + v.vaga + '</td>' +
                    '<td>' + v.totalUsos + '</td>' +
                    '<td>' + v.ultimaAtividade + '</td>' +
                    '<td><span class="badge ' + badgeClass + '">' + badgeTexto + '</span></td>';

                tbody.appendChild(tr);
            });
        })
        .catch(function(err) { console.error('Erro ao carregar saude:', err); });
}

// Grafico de entradas por hora
function carregarDemanda() {
    fetch(BACKEND_URL + '/api/relatorios/demanda')
        .then(function(r) { return r.json(); })
        .then(function(dados) {
            var container = document.getElementById('grafico-horas');
            container.innerHTML = '';

            var fluxo = dados.fluxoHorario;
            var maxEntradas = 1;
            fluxo.forEach(function(h) {
                if (h.entradas > maxEntradas) maxEntradas = h.entradas;
            });

            fluxo.forEach(function(h) {
                var col = document.createElement('div');
                col.className = 'hora-col';

                var barra = document.createElement('div');
                barra.className = 'hora-barra';
                var pct = maxEntradas > 0 ? (h.entradas / maxEntradas) * 100 : 0;
                barra.style.height = Math.max(pct, 2) + '%';
                barra.title = h.hora + ': ' + h.entradas + ' entradas';

                var label = document.createElement('div');
                label.className = 'hora-label';
                // Mostra so horas pares pra nao poluir
                var horaNum = parseInt(h.hora);
                label.textContent = (horaNum % 2 === 0) ? h.hora : '';

                col.appendChild(barra);
                col.appendChild(label);
                container.appendChild(col);
            });
        })
        .catch(function(err) { console.error('Erro ao carregar demanda:', err); });
}

// Grafico de dias da semana
function carregarDiasSemana() {
    fetch(BACKEND_URL + '/api/relatorios/demanda')
        .then(function(r) { return r.json(); })
        .then(function(dados) {
            var container = document.getElementById('grafico-dias');
            container.innerHTML = '';

            var dias = dados.distribuicaoSemanal;
            var maxMov = 1;
            dias.forEach(function(d) {
                if (d.totalMovimentacoes > maxMov) maxMov = d.totalMovimentacoes;
            });

            dias.forEach(function(d) {
                var row = document.createElement('div');
                row.className = 'dia-row';

                var label = document.createElement('div');
                label.className = 'dia-label';
                label.textContent = d.dia.substring(0, 3);

                var barraBg = document.createElement('div');
                barraBg.className = 'dia-barra-bg';

                var barra = document.createElement('div');
                barra.className = 'dia-barra';
                var pct = maxMov > 0 ? (d.totalMovimentacoes / maxMov) * 100 : 0;
                barra.style.width = Math.max(pct, 1) + '%';

                barraBg.appendChild(barra);

                var valor = document.createElement('div');
                valor.className = 'dia-valor';
                valor.textContent = d.totalMovimentacoes;

                row.appendChild(label);
                row.appendChild(barraBg);
                row.appendChild(valor);
                container.appendChild(row);
            });
        })
        .catch(function(err) { console.error('Erro ao carregar dias da semana:', err); });
}

// Configuracoes
function carregarConfig() {
    fetch(BACKEND_URL + '/api/configuracoes')
        .then(function(r) { return r.json(); })
        .then(function(config) {
            if (config && !config.erro) {
                document.getElementById('config-preco').value = config.precoHora;
                document.getElementById('config-tolerancia').value = config.tempoToleranciaMinutos;
            }
        })
        .catch(function(err) { console.error('Erro ao carregar config:', err); });
}

function salvarConfig() {
    var preco = document.getElementById('config-preco').value;
    var tolerancia = document.getElementById('config-tolerancia').value;

    if (!preco || !tolerancia) {
        document.getElementById('config-msg').textContent = 'Preencha todos os campos';
        document.getElementById('config-msg').style.color = '#e74c3c';
        return;
    }

    fetch(BACKEND_URL + '/api/configuracoes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            precoHora: parseFloat(preco),
            tempoToleranciaMinutos: parseInt(tolerancia)
        })
    })
    .then(function(r) { return r.json(); })
    .then(function(d) {
        document.getElementById('config-msg').textContent = 'Configuracoes salvas com sucesso!';
        document.getElementById('config-msg').style.color = '#2ecc71';
        setTimeout(function() {
            document.getElementById('config-msg').textContent = '';
        }, 3000);
    })
    .catch(function() {
        document.getElementById('config-msg').textContent = 'Erro ao salvar';
        document.getElementById('config-msg').style.color = '#e74c3c';
    });
}

// ============================================================
// INICIALIZACAO
// ============================================================

// Configura links de exportacao dinamicamente (evita URLs hardcoded)
document.querySelectorAll('a[href="#"]').forEach(function(link) {
    var texto = link.textContent.trim();
    if (texto.indexOf('EXCEL') !== -1) {
        link.href = BACKEND_URL + '/api/relatorios/exportar/excel';
    } else if (texto.indexOf('Demanda') !== -1) {
        link.href = BACKEND_URL + '/api/relatorios/exportar/demanda';
        link.target = '_blank';
    } else if (texto.indexOf('Sensores') !== -1) {
        link.href = BACKEND_URL + '/api/relatorios/exportar/saude';
        link.target = '_blank';
    } else if (texto.indexOf('Financeiro') !== -1) {
        link.href = BACKEND_URL + '/api/relatorios/exportar/permanencia';
        link.target = '_blank';
    }
});

carregarEstatisticas();
carregarVagas();
carregarHistorico();
carregarSaude();
carregarDemanda();
carregarDiasSemana();
carregarConfig();

// Atualiza dados periodicamente (a cada 30 segundos)
setInterval(function() {
    carregarEstatisticas();
    carregarHistorico();
    carregarSaude();
    carregarDemanda();
    carregarDiasSemana();
}, 30000);
