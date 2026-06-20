const express = require('express');
const router = express.Router();
const { listarVagas } = require('../controllers/vagaController');

// Rota GET para listar as vagas
router.get('/', listarVagas);

module.exports = router;