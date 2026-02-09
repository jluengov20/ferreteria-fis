# 🗄️ Base de Datos - Ferretería FIS

## 📋 Archivos
- `schema.sql` - Estructura completa de la base de datos
- `README.md` - Estas instrucciones

## 🚀 Instalación Rápida

### Opción 1: PostgreSQL Local
```bash
# Crear base de datos
createdb -U postgres ferreteria_db

# Ejecutar script
psql -U postgres -d ferreteria_db -f schema.sql
# 1. Crea la carpeta para scripts de base de datos
mkdir -p database-scripts

# 2. Crea el archivo schema.sql con la estructura COMPLETA
cat > database-scripts/schema.sql << 'EOF'
-- ============================================
-- BASE DE DATOS: FERRETERÍA FIS
-- ============================================

-- 1. Crear base de datos (ejecutar en pgAdmin o psql)
-- CREATE DATABASE ferreteria_db;

-- 2. Conectarse a la base de datos y crear tablas

-- Tabla de usuarios
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    tipo VARCHAR(20) DEFAULT 'cliente',
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    activo BOOLEAN DEFAULT TRUE
);

-- Tabla de productos
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10, 2) NOT NULL,
    categoria VARCHAR(100) NOT NULL,
    stock INTEGER DEFAULT 0,
    imagen VARCHAR(500),
    destacado BOOLEAN DEFAULT FALSE,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de órdenes
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    total DECIMAL(10, 2) NOT NULL,
    estado VARCHAR(50) DEFAULT 'pendiente',
    metodo_pago VARCHAR(50),
    direccion_envio TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de items de orden
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    nombre_producto VARCHAR(200) NOT NULL,
    precio_unitario DECIMAL(10, 2) NOT NULL,
    cantidad INTEGER NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL
);

-- Tabla de cotizaciones
CREATE TABLE IF NOT EXISTS quotations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    product VARCHAR(200) NOT NULL,
    message TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atendido BOOLEAN DEFAULT FALSE
);

-- ============================================
-- DATOS DE EJEMPLO
-- ============================================

-- Insertar usuario admin por defecto
INSERT INTO users (name, email, password, tipo) 
VALUES ('Administrador', 'admin@ferreteria.com', '$2a$10$YourHashedPasswordHere', 'admin')
ON CONFLICT (email) DO NOTHING;

-- Insertar productos de ejemplo
INSERT INTO products (nombre, descripcion, precio, categoria, stock, imagen, destacado) VALUES
('Taladro Percutor Profesional', '1200W con mandril 13mm', 55990.00, 'Herramientas Eléctricas', 15, 'taladro.jpg', true),
('Set de Llaves Combinadas', '12 piezas 8-19mm, acero cromo vanadio', 18990.00, 'Herramientas Manuales', 25, 'llaves.jpg', true),
('Kit de Seguridad', 'Cascos, guantes y lentes de Seguridad', 15990.00, 'Seguridad Industrial', 30, 'seguridad.jpg', true),
('Martillo de Carpintero', 'Martillo 16 oz mango de fibra de vidrio', 12990.00, 'Herramientas Manuales', 40, 'martillo.jpg', false),
('Destornillador Plano y Cruz', 'Juego 6 piezas profesional', 8990.00, 'Herramientas Manuales', 35, 'destornilladores.jpg', true),
('Sierra Circular', '1500W con hoja 185mm', 78990.00, 'Herramientas Eléctricas', 8, 'sierra.jpg', true),
('Pintura Latex Interior', '4 litros, color blanco mate', 24990.00, 'Pinturas', 20, 'pintura.jpg', false),
('Cemento Rapido', 'Bolsas 25kg fraguado rápido', 5990.00, 'Materiales de Construcción', 50, 'cemento.jpg', true)
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- ÍNDICES PARA MEJOR RENDIMIENTO
-- ============================================

CREATE INDEX IF NOT EXISTS idx_products_categoria ON products(categoria);
CREATE INDEX IF NOT EXISTS idx_products_destacado ON products(destacado);
CREATE INDEX IF NOT EXISTS idx_products_activo ON products(activo);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_fecha ON orders(fecha);

-- ============================================
-- FUNCIÓN PARA ACTUALIZAR TIMESTAMP
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers para actualizar automáticamente updated_at
DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at 
    BEFORE UPDATE ON products 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at 
    BEFORE UPDATE ON orders 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- VISTAS ÚTILES
-- ============================================

CREATE OR REPLACE VIEW vw_productos_disponibles AS
SELECT id, nombre, descripcion, precio, categoria, stock, imagen
FROM products
WHERE activo = true AND stock > 0;

CREATE OR REPLACE VIEW vw_productos_destacados AS
SELECT id, nombre, descripcion, precio, categoria, imagen
FROM products
WHERE destacado = true AND activo = true AND stock > 0;

-- ============================================
-- INSTRUCCIONES
-- ============================================

-- 1. Crear base de datos: CREATE DATABASE ferreteria_db;
-- 2. Conectarse: \c ferreteria_db
-- 3. Ejecutar este script: \i schema.sql
-- 4. Verificar: SELECT COUNT(*) FROM products;
