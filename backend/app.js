const express = require('express');
const cors = require('cors');
const vagaRoutes = require('./routes/vagaRoutes'); 
const relatorioRoutes = require('./routes/relatorioRoutes'); 
const configuracaoRoutes = require('./routes/configuracaoRoutes');

const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ mensagem: "API do Estacionamento rodando 100%!" });
});

app.use('/api/vagas', vagaRoutes); 
app.use('/api/relatorios', relatorioRoutes); 
app.use('/api/configuracoes', configuracaoRoutes);

module.exports = app;