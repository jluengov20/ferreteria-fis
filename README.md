# 1. Primero, completa el README.md correctamente
cat > README.md << 'EOF'
# 🛠️ Ferretería FIS - Sistema Web

Sistema completo de ferretería con frontend y backend.

## 🚀 Características
- Catálogo de productos
- Carrito de compras
- Backend en Node.js/Express
- Base de datos PostgreSQL
- Diseño responsive

## 📁 Estructura
- `index.html` - Página principal
- `script.js` - Lógica del frontend  
- `style.css` - Estilos
- `imagenes/` - Imágenes del proyecto
- `backend/` - Servidor Node.js
- `database-scripts/` - Scripts SQL

## 🔧 Instalación
1. Backend: `cd backend && npm install && node server.js`
2. Frontend: Abrir `index.html` en el navegador
3. Base de datos: Ejecutar `database-scripts/schema.sql`

## 👤 Autor
Jennifer Luengo - @jluengov20
EOF

# 2. Verifica si index.html existe y dónde
find . -name "index.html" -type f

# 3. Si no encuentra index.html en la raíz, muévelo
# Ejemplo si está en otra carpeta:
# mv frontend/index.html ./
# mv frontend/script.js ./
# mv frontend/style.css ./