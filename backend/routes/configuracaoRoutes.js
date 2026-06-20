const express = require('express');
const router = express.Router();
const { getConfiguracao, updateConfiguracao } = require('../controllers/configuracaoController');

// Rota para LER as configurações
router.get('/', getConfiguracao);

// Rota para ALTERAR as configurações
router.put('/', updateConfiguracao);

module.exports = router;