// routes.js - VERSIÓN ACTUALIZADA
const express = require('express');
const router = express.Router();
const productosController = require('./controllers/productosController');

// Rutas de productos
router.get('/productos', productosController.getAll);
router.get('/productos/destacados', productosController.getDestacados);
router.get('/productos/categoria/:categoria', productosController.getByCategoria);
router.get('/productos/search', productosController.search);
router.get('/productos/:id', productosController.getById);
router.post('/productos', productosController.create);
router.put('/productos/:id', productosController.update);
router.delete('/productos/:id', productosController.delete);

// Ruta de prueba
router.get('/test', (req, res) => {
  res.json({ 
    message: 'API funcionando',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

module.exports = router;