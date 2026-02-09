// backend/server.js
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Configuración CORS
app.use(cors());

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ruta de prueba
app.get('/api/test', (req, res) => {
  res.json({
    status: 'ok',
    message: '¡Backend funcionando desde Windows!',
    timestamp: new Date().toISOString(),
    sistema: 'Windows'
  });
});

// Ruta para productos (temporal - simula datos)
app.get('/api/productos', (req, res) => {
  const productos = [
    {
      id: 1,
      nombre: "Taladro Percutor Profesional",
      descripcion: "1200W con mandril 13mm",
      precio: 55990.00,
      categoria: "Herramientas Eléctricas",
      stock: 15,
      imagen: "./imagenes/productos/taladropercutor.png",
      destacado: true
    },
    {
      id: 2,
      nombre: "Set de Llaves Combinadas",
      descripcion: "12 piezas 8-19mm, acero cromo vanadio",
      precio: 18990.00,
      categoria: "Herramientas Manuales",
      stock: 25,
      imagen: "./imagenes/productos/setdellaves.jpg",
      destacado: true
    },
    {
      id: 3,
      nombre: "Kit de Seguridad",
      descripcion: "Cascos, guantes y lentes de Seguridad",
      precio: 15990.00,
      categoria: "Seguridad Industrial",
      stock: 30,
      imagen: "./imagenes/productos/kitdeseguridad.jpg",
      destacado: true
    }
  ];
  
  res.json({
    success: true,
    data: productos,
    count: productos.length
  });
});

// Ruta raíz
app.get('/', (req, res) => {
  res.json({
    message: 'API Ferretería FIS - Backend',
    endpoints: [
      '/api/test',
      '/api/productos',
      '/api/health'
    ],
    instrucciones: 'El frontend debe apuntar a http://localhost:5000'
  });
});

// Ruta health
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    server: 'Express Node.js',
    timestamp: new Date().toISOString(),
    platform: process.platform
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`
  🚀 SERVIDOR INICIADO EN WINDOWS
  ===============================
  🔗 URL: http://localhost:${PORT}
  📂 Directorio: ${__dirname}
  ⏰ Hora: ${new Date().toLocaleTimeString()}
  ===============================
  `);
  console.log('✅ Endpoints disponibles:');
  console.log(`   http://localhost:${PORT}/api/test`);
  console.log(`   http://localhost:${PORT}/api/productos`);
  console.log(`   http://localhost:${PORT}/api/health`);
});

// Manejo de errores
process.on('uncaughtException', (err) => {
  console.error('❌ Error no capturado:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Promesa rechazada:', reason);
});