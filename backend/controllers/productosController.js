// controllers/productosController.js
const Producto = require('../models/productoModel');

const productosController = {
  // Obtener todos los productos
  getAll: async (req, res) => {
    try {
      const productos = await Producto.getAll();
      res.json({
        success: true,
        data: productos,
        count: productos.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error al obtener productos',
        error: error.message
      });
    }
  },

  // Obtener producto por ID
  getById: async (req, res) => {
    try {
      const { id } = req.params;
      const producto = await Producto.getById(id);
      
      if (!producto) {
        return res.status(404).json({
          success: false,
          message: 'Producto no encontrado'
        });
      }
      
      res.json({
        success: true,
        data: producto
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error al obtener producto',
        error: error.message
      });
    }
  },

  // Crear nuevo producto
  create: async (req, res) => {
    try {
      const { nombre, descripcion, precio, stock, categoria } = req.body;
      
      // Validación básica
      if (!nombre || !precio) {
        return res.status(400).json({
          success: false,
          message: 'Nombre y precio son requeridos'
        });
      }
      
      const nuevoProducto = await Producto.create(
        nombre, 
        descripcion || '', 
        parseFloat(precio), 
        parseInt(stock) || 0, 
        categoria || 'General'
      );
      
      res.status(201).json({
        success: true,
        message: 'Producto creado exitosamente',
        data: nuevoProducto
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error al crear producto',
        error: error.message
      });
    }
  },

  // Actualizar producto
  update: async (req, res) => {
    try {
      const { id } = req.params;
      const { nombre, descripcion, precio, stock, categoria } = req.body;
      
      // Verificar si existe
      const productoExistente = await Producto.getById(id);
      if (!productoExistente) {
        return res.status(404).json({
          success: false,
          message: 'Producto no encontrado'
        });
      }
      
      const productoActualizado = await Producto.update(
        id,
        nombre || productoExistente.nombre,
        descripcion || productoExistente.descripcion,
        precio ? parseFloat(precio) : productoExistente.precio,
        stock ? parseInt(stock) : productoExistente.stock,
        categoria || productoExistente.categoria
      );
      
      res.json({
        success: true,
        message: 'Producto actualizado exitosamente',
        data: productoActualizado
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error al actualizar producto',
        error: error.message
      });
    }
  },

  // Eliminar producto
  delete: async (req, res) => {
    try {
      const { id } = req.params;
      
      // Verificar si existe
      const productoExistente = await Producto.getById(id);
      if (!productoExistente) {
        return res.status(404).json({
          success: false,
          message: 'Producto no encontrado'
        });
      }
      
      await Producto.delete(id);
      
      res.json({
        success: true,
        message: 'Producto eliminado exitosamente'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error al eliminar producto',
        error: error.message
      });
    }
  },

  // Buscar productos
  search: async (req, res) => {
    try {
      const { q } = req.query;
      
      if (!q) {
        return res.status(400).json({
          success: false,
          message: 'Parámetro de búsqueda requerido'
        });
      }
      
      const resultados = await Producto.search(q);
      
      res.json({
        success: true,
        data: resultados,
        count: resultados.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error en la búsqueda',
        error: error.message
      });
    }
  }
};

module.exports = productosController;