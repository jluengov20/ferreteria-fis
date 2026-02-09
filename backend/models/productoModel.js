// models/productoModel.js - VERSIÓN CORREGIDA
const db = require('../database');

class Producto {
  // Obtener todos los productos (incluyendo campos de la base de datos)
  static async getAll() {
    const result = await db.query(
      'SELECT * FROM products WHERE activo = true ORDER BY id'
    );
    return result.rows;
  }

  // Obtener producto por ID
  static async getById(id) {
    const result = await db.query(
      'SELECT * FROM products WHERE id = $1 AND activo = true', 
      [id]
    );
    return result.rows[0];
  }

  // Crear nuevo producto (incluyendo todos los campos)
  static async create(nombre, descripcion, precio, stock, categoria, imagen = null, destacado = false) {
    const result = await db.query(
      `INSERT INTO products 
       (nombre, descripcion, precio, stock, categoria, imagen, destacado) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) 
       RETURNING *`,
      [nombre, descripcion, precio, stock, categoria, imagen, destacado]
    );
    return result.rows[0];
  }

  // Actualizar producto (con todos los campos)
  static async update(id, nombre, descripcion, precio, stock, categoria, imagen = null, destacado = false) {
    const result = await db.query(
      `UPDATE products 
       SET nombre = $2, 
           descripcion = $3, 
           precio = $4, 
           stock = $5, 
           categoria = $6, 
           imagen = $7, 
           destacado = $8,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND activo = true 
       RETURNING *`,
      [id, nombre, descripcion, precio, stock, categoria, imagen, destacado]
    );
    return result.rows[0];
  }

  // Eliminar producto (borrado lógico)
  static async delete(id) {
    const result = await db.query(
      `UPDATE products 
       SET activo = false, 
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1 
       RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  // Buscar productos por nombre o descripción
  static async search(query) {
    const result = await db.query(
      `SELECT * FROM products 
       WHERE (nombre ILIKE $1 OR descripcion ILIKE $1) 
       AND activo = true 
       ORDER BY id`,
      [`%${query}%`]
    );
    return result.rows;
  }

  // Obtener productos destacados
  static async getDestacados() {
    const result = await db.query(
      'SELECT * FROM products WHERE destacado = true AND activo = true ORDER BY id LIMIT 10'
    );
    return result.rows;
  }

  // Obtener productos por categoría
  static async getByCategoria(categoria) {
    const result = await db.query(
      'SELECT * FROM products WHERE categoria = $1 AND activo = true ORDER BY id',
      [categoria]
    );
    return result.rows;
  }
}

module.exports = Producto;