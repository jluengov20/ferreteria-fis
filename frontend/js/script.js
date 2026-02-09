// FIS - Ferretería Industrial del Sur
// Archivo principal JavaScript - Versión completa corregida

// VARIABLES GLOBALES
let carrito = [];
let usuario = null;
let adminActivo = false;
let backendDisponible = false;
let sistemaInicializado = false; // Para evitar inicialización múltiple

// USUARIO ADMIN POR DEFECTO (solo para emergencias)
const ADMIN_DEFAULT = {
    id: 1,
    name: 'Administrador',
    email: 'admin@ferreteria.com',
    password: 'admin123',
    fechaRegistro: new Date().toISOString(),
    tipo: 'admin',
    direccion: 'Calle Principal 123',
    telefono: '+56912345678'
};

// CONFIGURACIÓN API
const API_URL = 'http://localhost:5000/api';

// ====================
// CLASE CARRITO MANAGER
// ====================

class CarritoManager {
    constructor() {
        this.carrito = JSON.parse(localStorage.getItem('fis-carrito')) || [];
        this.userId = usuario ? usuario.id : 1;
    }
    
    // Mostrar modal de pago
    showPaymentModal() {
        console.log("🛒 Mostrando modal de pago...");
        
        if (this.carrito.length === 0) {
            mostrarNotificacion('Tu carrito está vacío', 'error');
            return;
        }
        
        if (!usuario) {
            mostrarNotificacion('Debes iniciar sesión para completar la compra', 'error');
            abrirLogin();
            return;
        }
        
        this.renderOrderSummary();
        document.getElementById('paymentModal').style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }
    
    // Renderizar resumen de la compra
    renderOrderSummary() {
        const orderItems = document.getElementById('orderItems');
        const orderTotal = document.getElementById('orderTotal');
        
        if (!orderItems || !orderTotal) {
            console.error("❌ Elementos del resumen de compra no encontrados");
            return;
        }
        
        let total = 0;
        orderItems.innerHTML = '';
        
        this.carrito.forEach(item => {
            const subtotal = item.precio * item.cantidad;
            total += subtotal;
            
            const itemDiv = document.createElement('div');
            itemDiv.className = 'order-item';
            itemDiv.innerHTML = `
                <span>${item.nombre} x ${item.cantidad}</span>
                <span>$${subtotal.toLocaleString()}</span>
            `;
            orderItems.appendChild(itemDiv);
        });
        
        orderTotal.textContent = `$${total.toLocaleString()}`;
        
        // Establecer dirección del usuario si existe
        if (usuario && usuario.direccion) {
            document.getElementById('shippingAddress').value = usuario.direccion;
        }
        
        // Establecer teléfono del usuario si existe
        if (usuario && usuario.telefono) {
            const shippingPhone = document.getElementById('shippingPhone');
            if (shippingPhone) {
                shippingPhone.value = usuario.telefono;
            }
        }
    }
    
    // Confirmar compra
    async confirmPurchase() {
        console.log("✅ Confirmando compra...");
        
        const metodoPago = document.querySelector('input[name="paymentMethod"]:checked');
        if (!metodoPago) {
            this.showMessage('Por favor selecciona un método de pago', 'error');
            return;
        }
        
        const metodo = metodoPago.value;
        const direccion = document.getElementById('shippingAddress').value.trim();
        const telefonoInput = document.getElementById('shippingPhone');
        const telefono = telefonoInput ? telefonoInput.value.trim() : '';
        
        // Validar dirección
        if (!direccion) {
            this.showMessage('Por favor ingresa tu dirección de envío', 'error');
            return;
        }
        
        // Preparar datos para enviar al backend
        const orderData = {
            productos: this.carrito.map(item => ({
                id: item.id,
                nombre: item.nombre,
                precio: item.precio,
                cantidad: item.cantidad,
                subtotal: item.precio * item.cantidad
            })),
            total: this.carrito.reduce((total, item) => total + (item.precio * item.cantidad), 0),
            metodo_pago: metodo,
            direccion_envio: direccion,
            usuarioId: usuario ? usuario.id : null,
            usuarioNombre: usuario ? usuario.name : 'Cliente Anónimo',
            usuarioEmail: usuario ? usuario.email : 'anonimo@email.com',
            telefono: telefono
        };
        
        // Mostrar carga
        const confirmBtn = document.getElementById('confirmPurchase');
        if (!confirmBtn) {
            console.error("❌ Botón confirmPurchase no encontrado");
            return;
        }
        
        const originalText = confirmBtn.innerHTML;
        confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Procesando...';
        confirmBtn.disabled = true;
        
        try {
            console.log("📦 Enviando datos de la orden:", orderData);
            
            // Usar API local para almacenar la orden
            const response = await API.orders.create(orderData);
            
            if (response.success) {
                // ÉXITO: Limpiar carrito y mostrar mensaje
                this.carrito = [];
                localStorage.setItem('fis-carrito', JSON.stringify(this.carrito));
                
                // Actualizar interfaz
                actualizarCarrito();
                
                this.showMessage(
                    `¡Compra exitosa! Número de orden: ${response.data.id}. Total: $${response.data.total.toLocaleString()}`,
                    'success'
                );
                
                // Cerrar modales después de 2 segundos
                setTimeout(() => {
                    this.hidePaymentModal();
                    cerrarCarrito();
                    
                    // Mostrar alerta de confirmación
                    mostrarNotificacion(`✅ Orden #${response.data.id} creada exitosamente`, 'success');
                    
                    // Mostrar recibo detallado
                    alert(`🎉 ¡Compra exitosa!\n\nOrden #${response.data.id}\nTotal: $${response.data.total.toLocaleString()}\nMétodo de pago: ${metodo}\nDirección: ${direccion}\n\nGracias por tu compra. Te contactaremos pronto.`);
                    
                    // Actualizar datos del admin si está logueado como admin
                    if (usuario && usuario.tipo === 'admin') {
                        cargarEstadisticas();
                        cargarOrdenesCompletas();
                        cargarOrdenesRecientes();
                    }
                }, 2000);
                
            } else {
                // ERROR
                throw new Error(response.error || 'Error al procesar la compra');
            }
            
        } catch (error) {
            console.error('❌ Error al confirmar compra:', error);
            this.showMessage(`Error: ${error.message}`, 'error');
        } finally {
            // Restaurar botón
            confirmBtn.innerHTML = originalText;
            confirmBtn.disabled = false;
        }
    }
    
    // Mostrar mensajes en el modal
    showMessage(text, type = 'info') {
        const messageDiv = document.getElementById('paymentMessage');
        if (!messageDiv) return;
        
        messageDiv.innerHTML = text;
        messageDiv.className = `payment-message ${type}`;
        messageDiv.style.display = 'block';
        
        // Scroll al mensaje
        setTimeout(() => {
            messageDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    }
    
    // Ocultar modal de pago
    hidePaymentModal() {
        document.getElementById('paymentModal').style.display = 'none';
        document.body.style.overflow = 'auto';
        const messageDiv = document.getElementById('paymentMessage');
        if (messageDiv) {
            messageDiv.style.display = 'none';
        }
    }
    
    // Actualizar contador del carrito
    updateCartCount() {
        const count = this.carrito.reduce((total, item) => total + item.cantidad, 0);
        const cartCount = document.getElementById('cart-count');
        if (cartCount) {
            cartCount.textContent = count;
            cartCount.style.display = count > 0 ? 'block' : 'none';
        }
    }
}

// Instancia global del CarritoManager
let carritoManager = null;

// ====================
// FUNCIONES DE ADMINISTRACIÓN (NUEVAS - IMPLEMENTADAS)
// ====================

function cargarEstadisticas() {
    console.log("📊 Cargando estadísticas...");
    
    if (!usuario || usuario.tipo !== 'admin') {
        console.warn("⚠️  Usuario no es administrador, no puede cargar estadísticas");
        return;
    }
    
    try {
        // Obtener estadísticas básicas
        const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
        const productos = JSON.parse(localStorage.getItem('fis-productos') || '[]');
        const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
        
        const totalVentas = ordenes.reduce((total, orden) => total + orden.total, 0);
        const totalOrdenes = ordenes.length;
        const totalProductos = productos.length;
        const totalUsuarios = usuarios.length;
        
        console.log(`📈 Estadísticas cargadas:`);
        console.log(`   • ${totalOrdenes} órdenes totales`);
        console.log(`   • $${totalVentas.toLocaleString()} en ventas`);
        console.log(`   • ${totalProductos} productos`);
        console.log(`   • ${totalUsuarios} usuarios registrados`);
        
        // Actualizar UI si existe
        const statsElement = document.getElementById('adminStats');
        if (statsElement) {
            statsElement.innerHTML = `
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-top: 20px;">
                    <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; text-align: center;">
                        <h4 style="margin: 0 0 10px 0; color: #1976d2;">Órdenes</h4>
                        <p style="font-size: 24px; font-weight: bold; margin: 0;">${totalOrdenes}</p>
                    </div>
                    <div style="background: #e8f5e9; padding: 15px; border-radius: 8px; text-align: center;">
                        <h4 style="margin: 0 0 10px 0; color: #388e3c;">Ventas Totales</h4>
                        <p style="font-size: 24px; font-weight: bold; margin: 0;">$${totalVentas.toLocaleString()}</p>
                    </div>
                    <div style="background: #fff3e0; padding: 15px; border-radius: 8px; text-align: center;">
                        <h4 style="margin: 0 0 10px 0; color: #f57c00;">Productos</h4>
                        <p style="font-size: 24px; font-weight: bold; margin: 0;">${totalProductos}</p>
                    </div>
                    <div style="background: #f3e5f5; padding: 15px; border-radius: 8px; text-align: center;">
                        <h4 style="margin: 0 0 10px 0; color: #7b1fa2;">Usuarios</h4>
                        <p style="font-size: 24px; font-weight: bold; margin: 0;">${totalUsuarios}</p>
                    </div>
                </div>
            `;
        }
        
    } catch (error) {
        console.error("❌ Error cargando estadísticas:", error);
    }
}

function cargarOrdenesCompletas() {
    console.log("📋 Cargando órdenes completas...");
    
    if (!usuario || usuario.tipo !== 'admin') {
        console.warn("⚠️  Usuario no es administrador");
        return;
    }
    
    try {
        const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
        console.log(`✅ ${ordenes.length} órdenes cargadas`);
        
        // Aquí podrías actualizar una tabla de órdenes en el panel admin
        // Por ahora solo mostramos en consola
        
    } catch (error) {
        console.error("❌ Error cargando órdenes:", error);
    }
}

function cargarOrdenesRecientes() {
    console.log("🆕 Cargando órdenes recientes...");
    
    if (!usuario || usuario.tipo !== 'admin') {
        console.warn("⚠️  Usuario no es administrador");
        return;
    }
    
    try {
        const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
        
        // Ordenar por fecha (más recientes primero)
        const ordenesRecientes = ordenes
            .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
            .slice(0, 5); // Últimas 5 órdenes
        
        console.log(`✅ ${ordenesRecientes.length} órdenes recientes cargadas`);
        
        // Mostrar órdenes recientes en consola
        ordenesRecientes.forEach((orden, index) => {
            console.log(`   ${index + 1}. Orden #${orden.id} - $${orden.total.toLocaleString()} - ${orden.usuarioNombre}`);
        });
        
    } catch (error) {
        console.error("❌ Error cargando órdenes recientes:", error);
    }
}

// ====================
// FUNCIONES DE GESTIÓN DE USUARIOS (NUEVAS)
// ====================

function mostrarGestorUsuarios() {
    console.log("👥 Mostrando gestor de usuarios...");
    
    if (!usuario || usuario.tipo !== 'admin') {
        mostrarNotificacion('Acceso denegado. Se requieren permisos de administrador', 'error');
        return;
    }
    
    // Cargar usuarios
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    
    // Crear modal de gestión de usuarios
    const modalHTML = `
        <div id="userManagerModal" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:2000;display:flex;align-items:center;justify-content:center;">
            <div style="background:white;width:90%;max-width:900px;max-height:90vh;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;">
                <div style="background:#2c3e50;color:white;padding:20px;display:flex;justify-content:space-between;align-items:center;">
                    <h2 style="margin:0;"><i class="fas fa-users-cog"></i> Gestor de Usuarios</h2>
                    <button onclick="document.getElementById('userManagerModal').remove()" style="background:none;border:none;color:white;font-size:24px;cursor:pointer;">×</button>
                </div>
                
                <div style="padding:20px;overflow-y:auto;">
                    <div style="margin-bottom:20px;">
                        <button onclick="mostrarFormularioCrearUsuario()" style="background:#27ae60;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;margin-right:10px;">
                            <i class="fas fa-user-plus"></i> Nuevo Usuario
                        </button>
                        <button onclick="cargarTablaUsuarios()" style="background:#3498db;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                            <i class="fas fa-sync"></i> Refrescar
                        </button>
                    </div>
                    
                    <div id="userTableContainer">
                        <table style="width:100%;border-collapse:collapse;">
                            <thead>
                                <tr style="background:#f8f9fa;">
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">ID</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Nombre</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Email</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Tipo</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Registro</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="userTableBody">
                                ${usuarios.map(user => `
                                    <tr style="border-bottom:1px solid #dee2e6;">
                                        <td style="padding:12px;">${user.id}</td>
                                        <td style="padding:12px;">${user.name}</td>
                                        <td style="padding:12px;">${user.email}</td>
                                        <td style="padding:12px;">
                                            <span style="background:${user.tipo === 'admin' ? '#dc3545' : '#28a745'};color:white;padding:4px 8px;border-radius:4px;font-size:12px;">
                                                ${user.tipo === 'admin' ? 'Admin' : 'Cliente'}
                                            </span>
                                        </td>
                                        <td style="padding:12px;">${new Date(user.fechaRegistro).toLocaleDateString()}</td>
                                        <td style="padding:12px;">
                                            <button onclick="editarUsuario(${user.id})" style="background:#17a2b8;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;margin-right:5px;">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                            <button onclick="eliminarUsuario(${user.id})" style="background:#dc3545;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;" ${user.id === usuario.id ? 'disabled' : ''}>
                                                <i class="fas fa-trash"></i>
                                            </button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                    
                    <div style="margin-top:20px;color:#666;font-size:14px;">
                        <p>Total: ${usuarios.length} usuarios registrados</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remover modal anterior si existe
    const existingModal = document.getElementById('userManagerModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Agregar nuevo modal
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function mostrarFormularioCrearUsuario() {
    const formHTML = `
        <div id="createUserForm" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:2100;display:flex;align-items:center;justify-content:center;">
            <div style="background:white;width:90%;max-width:500px;border-radius:10px;overflow:hidden;">
                <div style="background:#3498db;color:white;padding:20px;">
                    <h3 style="margin:0;"><i class="fas fa-user-plus"></i> Crear Nuevo Usuario</h3>
                </div>
                
                <div style="padding:20px;">
                    <form id="newUserForm" onsubmit="crearNuevoUsuario(event)">
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Nombre completo *</label>
                            <input type="text" id="newUserName" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Email *</label>
                            <input type="email" id="newUserEmail" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Contraseña *</label>
                            <input type="password" id="newUserPassword" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Tipo de usuario *</label>
                            <select id="newUserType" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                                <option value="cliente">Cliente</option>
                                <option value="admin">Administrador</option>
                            </select>
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Dirección</label>
                            <input type="text" id="newUserAddress" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:20px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Teléfono</label>
                            <input type="tel" id="newUserPhone" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="display:flex;justify-content:space-between;">
                            <button type="button" onclick="document.getElementById('createUserForm').remove()" style="background:#6c757d;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                                Cancelar
                            </button>
                            <button type="submit" style="background:#28a745;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                                <i class="fas fa-save"></i> Guardar Usuario
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', formHTML);
}

function crearNuevoUsuario(event) {
    event.preventDefault();
    
    const name = document.getElementById('newUserName').value.trim();
    const email = document.getElementById('newUserEmail').value.trim();
    const password = document.getElementById('newUserPassword').value;
    const tipo = document.getElementById('newUserType').value;
    const direccion = document.getElementById('newUserAddress').value.trim();
    const telefono = document.getElementById('newUserPhone').value.trim();
    
    // Validaciones básicas
    if (!name || !email || !password) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'error');
        return;
    }
    
    // Cargar usuarios existentes
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    
    // Verificar si el email ya existe
    if (usuarios.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        mostrarNotificacion('El email ya está registrado', 'error');
        return;
    }
    
    // Crear nuevo usuario
    const nuevoUsuario = {
        id: Date.now(),
        name: name,
        email: email,
        password: password, // En un sistema real, esto debería estar encriptado
        tipo: tipo,
        direccion: direccion,
        telefono: telefono,
        fechaRegistro: new Date().toISOString()
    };
    
    usuarios.push(nuevoUsuario);
    localStorage.setItem('fis-usuarios', JSON.stringify(usuarios));
    
    // Cerrar formulario
    document.getElementById('createUserForm').remove();
    
    // Actualizar tabla
    cargarTablaUsuarios();
    
    mostrarNotificacion('Usuario creado exitosamente', 'success');
}

function cargarTablaUsuarios() {
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    const userTableBody = document.getElementById('userTableBody');
    
    if (userTableBody) {
        userTableBody.innerHTML = usuarios.map(user => `
            <tr style="border-bottom:1px solid #dee2e6;">
                <td style="padding:12px;">${user.id}</td>
                <td style="padding:12px;">${user.name}</td>
                <td style="padding:12px;">${user.email}</td>
                <td style="padding:12px;">
                    <span style="background:${user.tipo === 'admin' ? '#dc3545' : '#28a745'};color:white;padding:4px 8px;border-radius:4px;font-size:12px;">
                        ${user.tipo === 'admin' ? 'Admin' : 'Cliente'}
                    </span>
                </td>
                <td style="padding:12px;">${new Date(user.fechaRegistro).toLocaleDateString()}</td>
                <td style="padding:12px;">
                    <button onclick="editarUsuario(${user.id})" style="background:#17a2b8;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;margin-right:5px;">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button onclick="eliminarUsuario(${user.id})" style="background:#dc3545;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;" ${user.id === usuario.id ? 'disabled' : ''}>
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }
}

function editarUsuario(userId) {
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    const user = usuarios.find(u => u.id === userId);
    
    if (!user) {
        mostrarNotificacion('Usuario no encontrado', 'error');
        return;
    }
    
    const formHTML = `
        <div id="editUserForm" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:2100;display:flex;align-items:center;justify-content:center;">
            <div style="background:white;width:90%;max-width:500px;border-radius:10px;overflow:hidden;">
                <div style="background:#17a2b8;color:white;padding:20px;">
                    <h3 style="margin:0;"><i class="fas fa-user-edit"></i> Editar Usuario</h3>
                </div>
                
                <div style="padding:20px;">
                    <form id="editUserFormData" onsubmit="guardarEdicionUsuario(event, ${userId})">
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Nombre completo *</label>
                            <input type="text" id="editUserName" value="${user.name}" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Email *</label>
                            <input type="email" id="editUserEmail" value="${user.email}" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Nueva contraseña (dejar vacío para no cambiar)</label>
                            <input type="password" id="editUserPassword" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Tipo de usuario *</label>
                            <select id="editUserType" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                                <option value="cliente" ${user.tipo === 'cliente' ? 'selected' : ''}>Cliente</option>
                                <option value="admin" ${user.tipo === 'admin' ? 'selected' : ''}>Administrador</option>
                            </select>
                        </div>
                        
                        <div style="margin-bottom:15px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Dirección</label>
                            <input type="text" id="editUserAddress" value="${user.direccion || ''}" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="margin-bottom:20px;">
                            <label style="display:block;margin-bottom:5px;font-weight:bold;">Teléfono</label>
                            <input type="tel" id="editUserPhone" value="${user.telefono || ''}" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                        </div>
                        
                        <div style="display:flex;justify-content:space-between;">
                            <button type="button" onclick="document.getElementById('editUserForm').remove()" style="background:#6c757d;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                                Cancelar
                            </button>
                            <button type="submit" style="background:#28a745;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                                <i class="fas fa-save"></i> Guardar Cambios
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `;
    
    // Remover formulario anterior si existe
    const existingForm = document.getElementById('editUserForm');
    if (existingForm) {
        existingForm.remove();
    }
    
    document.body.insertAdjacentHTML('beforeend', formHTML);
}

function guardarEdicionUsuario(event, userId) {
    event.preventDefault();
    
    const name = document.getElementById('editUserName').value.trim();
    const email = document.getElementById('editUserEmail').value.trim();
    const password = document.getElementById('editUserPassword').value;
    const tipo = document.getElementById('editUserType').value;
    const direccion = document.getElementById('editUserAddress').value.trim();
    const telefono = document.getElementById('editUserPhone').value.trim();
    
    // Validaciones básicas
    if (!name || !email) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'error');
        return;
    }
    
    // Cargar usuarios existentes
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    const userIndex = usuarios.findIndex(u => u.id === userId);
    
    if (userIndex === -1) {
        mostrarNotificacion('Usuario no encontrado', 'error');
        return;
    }
    
    // Actualizar usuario
    usuarios[userIndex].name = name;
    usuarios[userIndex].email = email;
    usuarios[userIndex].tipo = tipo;
    usuarios[userIndex].direccion = direccion;
    usuarios[userIndex].telefono = telefono;
    
    // Actualizar contraseña solo si se proporcionó una nueva
    if (password) {
        usuarios[userIndex].password = password;
    }
    
    // Si el usuario editado es el usuario actual, actualizar en memoria
    if (usuario && usuario.id === userId) {
        usuario = usuarios[userIndex];
        localStorage.setItem('fis-usuario', JSON.stringify(usuario));
        actualizarUsuario();
    }
    
    localStorage.setItem('fis-usuarios', JSON.stringify(usuarios));
    
    // Cerrar formulario
    document.getElementById('editUserForm').remove();
    
    // Actualizar tabla
    cargarTablaUsuarios();
    
    mostrarNotificacion('Usuario actualizado exitosamente', 'success');
}

function eliminarUsuario(userId) {
    if (userId === usuario.id) {
        mostrarNotificacion('No puedes eliminar tu propio usuario', 'error');
        return;
    }
    
    if (!confirm('¿Estás seguro de eliminar este usuario? Esta acción no se puede deshacer.')) {
        return;
    }
    
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    const usuariosFiltrados = usuarios.filter(u => u.id !== userId);
    
    localStorage.setItem('fis-usuarios', JSON.stringify(usuariosFiltrados));
    
    // Actualizar tabla
    cargarTablaUsuarios();
    
    mostrarNotificacion('Usuario eliminado exitosamente', 'success');
}

// ====================
// FUNCIONES DE GESTIÓN DE ÓRDENES (NUEVAS)
// ====================

function mostrarGestorOrdenes() {
    console.log("📋 Mostrando gestor de órdenes...");
    
    if (!usuario || usuario.tipo !== 'admin') {
        mostrarNotificacion('Acceso denegado. Se requieren permisos de administrador', 'error');
        return;
    }
    
    // Cargar órdenes
    const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
    
    // Crear modal de gestión de órdenes
    const modalHTML = `
        <div id="orderManagerModal" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:2000;display:flex;align-items:center;justify-content:center;">
            <div style="background:white;width:95%;max-width:1200px;max-height:90vh;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;">
                <div style="background:#2c3e50;color:white;padding:20px;display:flex;justify-content:space-between;align-items:center;">
                    <h2 style="margin:0;"><i class="fas fa-clipboard-list"></i> Gestor de Órdenes</h2>
                    <button onclick="document.getElementById('orderManagerModal').remove()" style="background:none;border:none;color:white;font-size:24px;cursor:pointer;">×</button>
                </div>
                
                <div style="padding:20px;overflow-y:auto;">
                    <div style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;">
                        <div>
                            <button onclick="cargarTablaOrdenes()" style="background:#3498db;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                                <i class="fas fa-sync"></i> Refrescar
                            </button>
                        </div>
                        <div>
                            <select id="filterStatus" onchange="filtrarOrdenes()" style="padding:10px;border:1px solid #ddd;border-radius:5px;">
                                <option value="todas">Todas las órdenes</option>
                                <option value="pendiente">Pendientes</option>
                                <option value="procesando">Procesando</option>
                                <option value="completado">Completadas</option>
                                <option value="cancelado">Canceladas</option>
                            </select>
                        </div>
                    </div>
                    
                    <div id="orderTableContainer">
                        <table style="width:100%;border-collapse:collapse;font-size:14px;">
                            <thead>
                                <tr style="background:#f8f9fa;">
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">ID</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Cliente</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Productos</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Total</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Estado</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Fecha</th>
                                    <th style="padding:12px;text-align:left;border-bottom:2px solid #dee2e6;">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="orderTableBody">
                                ${ordenes.map(orden => `
                                    <tr style="border-bottom:1px solid #dee2e6;">
                                        <td style="padding:12px;">#${orden.id}</td>
                                        <td style="padding:12px;">
                                            <strong>${orden.usuarioNombre}</strong><br>
                                            <small>${orden.usuarioEmail}</small>
                                        </td>
                                        <td style="padding:12px;">
                                            ${orden.productos ? orden.productos.length : 0} productos
                                        </td>
                                        <td style="padding:12px;">
                                            <strong>$${orden.total ? orden.total.toLocaleString() : '0'}</strong>
                                        </td>
                                        <td style="padding:12px;">
                                            ${obtenerBadgeEstado(orden.estado || 'pendiente')}
                                        </td>
                                        <td style="padding:12px;">
                                            ${new Date(orden.fecha).toLocaleDateString()}<br>
                                            <small>${new Date(orden.fecha).toLocaleTimeString()}</small>
                                        </td>
                                        <td style="padding:12px;">
                                            <button onclick="verDetalleOrden(${orden.id})" style="background:#17a2b8;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;margin-right:5px;">
                                                <i class="fas fa-eye"></i>
                                            </button>
                                            <button onclick="cambiarEstadoOrden(${orden.id})" style="background:#28a745;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                    
                    <div style="margin-top:20px;color:#666;font-size:14px;">
                        <p>Total: ${ordenes.length} órdenes encontradas</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remover modal anterior si existe
    const existingModal = document.getElementById('orderManagerModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Agregar nuevo modal
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function obtenerBadgeEstado(estado) {
    const colores = {
        pendiente: 'warning',
        procesando: 'info',
        completado: 'success',
        cancelado: 'danger'
    };
    
    const textos = {
        pendiente: 'Pendiente',
        procesando: 'Procesando',
        completado: 'Completado',
        cancelado: 'Cancelado'
    };
    
    const color = colores[estado] || 'secondary';
    const texto = textos[estado] || estado;
    
    return `<span style="background:var(--${color});color:white;padding:4px 8px;border-radius:4px;font-size:12px;">${texto}</span>`;
}

function cargarTablaOrdenes() {
    const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
    const orderTableBody = document.getElementById('orderTableBody');
    
    if (orderTableBody) {
        orderTableBody.innerHTML = ordenes.map(orden => `
            <tr style="border-bottom:1px solid #dee2e6;">
                <td style="padding:12px;">#${orden.id}</td>
                <td style="padding:12px;">
                    <strong>${orden.usuarioNombre}</strong><br>
                    <small>${orden.usuarioEmail}</small>
                </td>
                <td style="padding:12px;">
                    ${orden.productos ? orden.productos.length : 0} productos
                </td>
                <td style="padding:12px;">
                    <strong>$${orden.total ? orden.total.toLocaleString() : '0'}</strong>
                </td>
                <td style="padding:12px;">
                    ${obtenerBadgeEstado(orden.estado || 'pendiente')}
                </td>
                <td style="padding:12px;">
                    ${new Date(orden.fecha).toLocaleDateString()}<br>
                    <small>${new Date(orden.fecha).toLocaleTimeString()}</small>
                </td>
                <td style="padding:12px;">
                    <button onclick="verDetalleOrden(${orden.id})" style="background:#17a2b8;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;margin-right:5px;">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button onclick="cambiarEstadoOrden(${orden.id})" style="background:#28a745;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;">
                        <i class="fas fa-edit"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }
}

function filtrarOrdenes() {
    const filtro = document.getElementById('filterStatus').value;
    const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
    const orderTableBody = document.getElementById('orderTableBody');
    
    if (!orderTableBody) return;
    
    let ordenesFiltradas = ordenes;
    
    if (filtro !== 'todas') {
        ordenesFiltradas = ordenes.filter(orden => orden.estado === filtro);
    }
    
    orderTableBody.innerHTML = ordenesFiltradas.map(orden => `
        <tr style="border-bottom:1px solid #dee2e6;">
            <td style="padding:12px;">#${orden.id}</td>
            <td style="padding:12px;">
                <strong>${orden.usuarioNombre}</strong><br>
                <small>${orden.usuarioEmail}</small>
            </td>
            <td style="padding:12px;">
                ${orden.productos ? orden.productos.length : 0} productos
            </td>
            <td style="padding:12px;">
                <strong>$${orden.total ? orden.total.toLocaleString() : '0'}</strong>
            </td>
            <td style="padding:12px;">
                ${obtenerBadgeEstado(orden.estado || 'pendiente')}
            </td>
            <td style="padding:12px;">
                ${new Date(orden.fecha).toLocaleDateString()}<br>
                <small>${new Date(orden.fecha).toLocaleTimeString()}</small>
            </td>
            <td style="padding:12px;">
                <button onclick="verDetalleOrden(${orden.id})" style="background:#17a2b8;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;margin-right:5px;">
                    <i class="fas fa-eye"></i>
                </button>
                <button onclick="cambiarEstadoOrden(${orden.id})" style="background:#28a745;color:white;border:none;padding:5px 10px;border-radius:3px;cursor:pointer;">
                    <i class="fas fa-edit"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

function verDetalleOrden(orderId) {
    const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
    const orden = ordenes.find(o => o.id === orderId);
    
    if (!orden) {
        mostrarNotificacion('Orden no encontrada', 'error');
        return;
    }
    
    const productosHTML = orden.productos ? orden.productos.map(producto => `
        <tr>
            <td style="padding:10px;border-bottom:1px solid #eee;">${producto.nombre}</td>
            <td style="padding:10px;border-bottom:1px solid #eee;text-align:center;">${producto.cantidad}</td>
            <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">$${producto.precio.toLocaleString()}</td>
            <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">$${(producto.precio * producto.cantidad).toLocaleString()}</td>
        </tr>
    `).join('') : '';
    
    const detalleHTML = `
        <div id="orderDetailModal" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:2100;display:flex;align-items:center;justify-content:center;">
            <div style="background:white;width:95%;max-width:800px;max-height:90vh;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;">
                <div style="background:#17a2b8;color:white;padding:20px;display:flex;justify-content:space-between;align-items:center;">
                    <h3 style="margin:0;"><i class="fas fa-file-invoice"></i> Detalle de Orden #${orden.id}</h3>
                    <button onclick="document.getElementById('orderDetailModal').remove()" style="background:none;border:none;color:white;font-size:24px;cursor:pointer;">×</button>
                </div>
                
                <div style="padding:20px;overflow-y:auto;">
                    <div style="margin-bottom:20px;background:#f8f9fa;padding:15px;border-radius:8px;">
                        <h4 style="margin-top:0;color:#2c3e50;">Información del Cliente</h4>
                        <p><strong>Nombre:</strong> ${orden.usuarioNombre}</p>
                        <p><strong>Email:</strong> ${orden.usuarioEmail}</p>
                        <p><strong>Dirección:</strong> ${orden.direccion_envio}</p>
                        <p><strong>Teléfono:</strong> ${orden.telefono || 'No especificado'}</p>
                    </div>
                    
                    <div style="margin-bottom:20px;">
                        <h4 style="color:#2c3e50;">Productos</h4>
                        <table style="width:100%;border-collapse:collapse;">
                            <thead>
                                <tr style="background:#f8f9fa;">
                                    <th style="padding:10px;text-align:left;">Producto</th>
                                    <th style="padding:10px;text-align:center;">Cantidad</th>
                                    <th style="padding:10px;text-align:right;">Precio Unitario</th>
                                    <th style="padding:10px;text-align:right;">Subtotal</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${productosHTML}
                                <tr style="background:#f8f9fa;font-weight:bold;">
                                    <td colspan="3" style="padding:10px;text-align:right;">Total:</td>
                                    <td style="padding:10px;text-align:right;">$${orden.total.toLocaleString()}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    
                    <div style="display:flex;justify-content:space-between;margin-top:20px;">
                        <div>
                            <p><strong>Método de pago:</strong> ${orden.metodo_pago}</p>
                            <p><strong>Fecha:</strong> ${new Date(orden.fecha).toLocaleString()}</p>
                        </div>
                        <div>
                            <p><strong>Estado:</strong> ${obtenerBadgeEstado(orden.estado || 'pendiente')}</p>
                        </div>
                    </div>
                    
                    <div style="margin-top:20px;text-align:center;">
                        <button onclick="document.getElementById('orderDetailModal').remove()" style="background:#6c757d;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remover modal anterior si existe
    const existingModal = document.getElementById('orderDetailModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    document.body.insertAdjacentHTML('beforeend', detalleHTML);
}

function cambiarEstadoOrden(orderId) {
    const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
    const ordenIndex = ordenes.findIndex(o => o.id === orderId);
    
    if (ordenIndex === -1) {
        mostrarNotificacion('Orden no encontrada', 'error');
        return;
    }
    
    const orden = ordenes[ordenIndex];
    const estados = ['pendiente', 'procesando', 'completado', 'cancelado'];
    const estadoActual = orden.estado || 'pendiente';
    const estadoIndex = estados.indexOf(estadoActual);
    const siguienteEstado = estados[(estadoIndex + 1) % estados.length];
    
    if (confirm(`¿Cambiar estado de la orden #${orderId} de "${estadoActual}" a "${siguienteEstado}"?`)) {
        ordenes[ordenIndex].estado = siguienteEstado;
        localStorage.setItem('fis-ordenes', JSON.stringify(ordenes));
        
        cargarTablaOrdenes();
        mostrarNotificacion(`Estado de la orden #${orderId} actualizado a "${siguienteEstado}"`, 'success');
    }
}

// ====================
// FUNCIÓN actualizarUsuario
// ====================

function actualizarUsuario() {
    console.log("👤 Actualizando información de usuario...");
    
    const usuarioInfo = document.getElementById('usuario-info');
    const loginBtn = document.getElementById('login-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const adminPanelBtn = document.getElementById('admin-panel-btn');
    
    // Verificar si los elementos existen
    if (!usuarioInfo || !loginBtn || !logoutBtn || !adminPanelBtn) {
        console.warn("⚠️ Algunos elementos de usuario no se encontraron en el DOM");
        return;
    }
    
    if (usuario) {
        console.log(`✅ Usuario logueado: ${usuario.name || usuario.email}`);
        
        // Actualizar información del usuario
        usuarioInfo.textContent = `Bienvenido, ${usuario.name || usuario.email}`;
        usuarioInfo.style.display = 'inline-block';
        
        // Mostrar botón de logout y ocultar login
        logoutBtn.style.display = 'inline-block';
        loginBtn.style.display = 'none';
        
        // Mostrar panel admin si es administrador
        if (usuario.tipo === 'admin') {
            adminPanelBtn.style.display = 'inline-block';
            adminActivo = true;
        } else {
            adminPanelBtn.style.display = 'none';
            adminActivo = false;
        }
    } else {
        console.log("👤 No hay usuario logueado");
        
        // Ocultar información del usuario
        usuarioInfo.style.display = 'none';
        
        // Mostrar botón de login y ocultar logout
        logoutBtn.style.display = 'none';
        loginBtn.style.display = 'inline-block';
        adminPanelBtn.style.display = 'none';
        adminActivo = false;
    }
    
    // Actualizar CarritoManager
    if (carritoManager) {
        carritoManager.userId = usuario ? usuario.id : null;
    }
}

// ====================
// FUNCIONES DE AUTENTICACIÓN Y REGISTRO (COMPLETAS)
// ====================

function abrirLogin() {
    console.log("🔓 Abriendo modal de login...");
    
    // Crear modal de login/registro
    const modalHTML = `
        <div id="loginModal" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:2000;display:flex;align-items:center;justify-content:center;">
            <div style="background:white;width:90%;max-width:400px;border-radius:10px;overflow:hidden;">
                <div style="background:#3498db;color:white;padding:20px;text-align:center;">
                    <h2 style="margin:0;"><i class="fas fa-user-circle"></i> Iniciar Sesión / Registrarse</h2>
                </div>
                
                <div style="padding:20px;">
                    <div id="loginTabs" style="margin-bottom:20px;">
                        <button id="tabLogin" onclick="mostrarLogin()" style="background:#3498db;color:white;border:none;padding:10px 20px;border-radius:5px 0 0 5px;cursor:pointer;width:50%;">Iniciar Sesión</button>
                        <button id="tabRegister" onclick="mostrarRegistro()" style="background:#e0e0e0;color:#333;border:none;padding:10px 20px;border-radius:0 5px 5px 0;cursor:pointer;width:50%;">Registrarse</button>
                    </div>
                    
                    <!-- Formulario de Login -->
                    <div id="loginFormContainer">
                        <form id="loginForm" onsubmit="iniciarSesion(event)">
                            <div style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Email *</label>
                                <input type="email" id="loginEmail" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="margin-bottom:20px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Contraseña *</label>
                                <input type="password" id="loginPassword" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="text-align:center;">
                                <button type="submit" style="background:#28a745;color:white;border:none;padding:12px 30px;border-radius:5px;cursor:pointer;width:100%;">
                                    <i class="fas fa-sign-in-alt"></i> Iniciar Sesión
                                </button>
                            </div>
                        </form>
                    </div>
                    
                    <!-- Formulario de Registro -->
                    <div id="registerFormContainer" style="display:none;">
                        <form id="registerForm" onsubmit="registrarUsuario(event)">
                            <div style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Nombre completo *</label>
                                <input type="text" id="registerName" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Email *</label>
                                <input type="email" id="registerEmail" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Contraseña *</label>
                                <input type="password" id="registerPassword" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Confirmar Contraseña *</label>
                                <input type="password" id="registerConfirmPassword" required style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="margin-bottom:15px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Dirección</label>
                                <input type="text" id="registerAddress" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="margin-bottom:20px;">
                                <label style="display:block;margin-bottom:5px;font-weight:bold;">Teléfono</label>
                                <input type="tel" id="registerPhone" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:4px;">
                            </div>
                            
                            <div style="text-align:center;">
                                <button type="submit" style="background:#28a745;color:white;border:none;padding:12px 30px;border-radius:5px;cursor:pointer;width:100%;">
                                    <i class="fas fa-user-plus"></i> Registrarse
                                </button>
                            </div>
                        </form>
                    </div>
                    
                    <div style="margin-top:20px;text-align:center;">
                        <button onclick="document.getElementById('loginModal').remove()" style="background:#6c757d;color:white;border:none;padding:10px 20px;border-radius:5px;cursor:pointer;">
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remover modal anterior si existe
    const existingModal = document.getElementById('loginModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Agregar nuevo modal
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Inicializar en pestaña de login
    mostrarLogin();
}

function mostrarLogin() {
    document.getElementById('loginFormContainer').style.display = 'block';
    document.getElementById('registerFormContainer').style.display = 'none';
    document.getElementById('tabLogin').style.background = '#3498db';
    document.getElementById('tabLogin').style.color = 'white';
    document.getElementById('tabRegister').style.background = '#e0e0e0';
    document.getElementById('tabRegister').style.color = '#333';
}

function mostrarRegistro() {
    document.getElementById('loginFormContainer').style.display = 'none';
    document.getElementById('registerFormContainer').style.display = 'block';
    document.getElementById('tabLogin').style.background = '#e0e0e0';
    document.getElementById('tabLogin').style.color = '#333';
    document.getElementById('tabRegister').style.background = '#3498db';
    document.getElementById('tabRegister').style.color = 'white';
}

function iniciarSesion(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    if (!email || !password) {
        mostrarNotificacion('Por favor complete todos los campos', 'error');
        return;
    }
    
    // Cargar usuarios
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    
    // Buscar usuario
    const usuarioEncontrado = usuarios.find(u => 
        u.email.toLowerCase() === email.toLowerCase() && 
        u.password === password
    );
    
    if (usuarioEncontrado) {
        // Login exitoso
        usuario = usuarioEncontrado;
        localStorage.setItem('fis-usuario', JSON.stringify(usuario));
        
        // Cerrar modal
        document.getElementById('loginModal').remove();
        
        // Actualizar interfaz
        actualizarUsuario();
        
        // Actualizar CarritoManager
        if (carritoManager) {
            carritoManager.userId = usuario.id;
        }
        
        mostrarNotificacion(`Bienvenido, ${usuario.name}!`, 'success');
        
    } else {
        mostrarNotificacion('Email o contraseña incorrectos', 'error');
    }
}

function registrarUsuario(event) {
    event.preventDefault();
    
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    const direccion = document.getElementById('registerAddress').value.trim();
    const telefono = document.getElementById('registerPhone').value.trim();
    
    // Validaciones
    if (!name || !email || !password || !confirmPassword) {
        mostrarNotificacion('Por favor complete todos los campos requeridos', 'error');
        return;
    }
    
    if (password !== confirmPassword) {
        mostrarNotificacion('Las contraseñas no coinciden', 'error');
        return;
    }
    
    if (password.length < 6) {
        mostrarNotificacion('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
    }
    
    // Cargar usuarios existentes
    const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
    
    // Verificar si el email ya existe
    if (usuarios.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        mostrarNotificacion('El email ya está registrado', 'error');
        return;
    }
    
    // Crear nuevo usuario
    const nuevoUsuario = {
        id: Date.now(),
        name: name,
        email: email,
        password: password,
        tipo: 'cliente',
        direccion: direccion,
        telefono: telefono,
        fechaRegistro: new Date().toISOString()
    };
    
    usuarios.push(nuevoUsuario);
    localStorage.setItem('fis-usuarios', JSON.stringify(usuarios));
    
    // Auto login
    usuario = nuevoUsuario;
    localStorage.setItem('fis-usuario', JSON.stringify(usuario));
    
    // Cerrar modal
    document.getElementById('loginModal').remove();
    
    // Actualizar interfaz
    actualizarUsuario();
    
    // Actualizar CarritoManager
    if (carritoManager) {
        carritoManager.userId = usuario.id;
    }
    
    mostrarNotificacion(`¡Registro exitoso! Bienvenido, ${name}!`, 'success');
}

function cerrarSesion() {
    console.log("🔒 Cerrando sesión...");
    
    if (usuario) {
        mostrarNotificacion(`Sesión cerrada - Adiós ${usuario.name}`, 'info');
    }
    
    usuario = null;
    localStorage.removeItem('fis-usuario');
    adminActivo = false;
    
    actualizarUsuario();
}

function mostrarPanelAdmin() {
    if (!usuario || usuario.tipo !== 'admin') {
        mostrarNotificacion('Acceso denegado. Se requieren permisos de administrador', 'error');
        return;
    }
    
    console.log("👑 Mostrando panel de administración...");
    
    // Cargar estadísticas
    cargarEstadisticas();
    
    // Crear panel de administración
    const adminPanelHTML = `
        <div id="adminModal" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:2000;display:flex;align-items:center;justify-content:center;">
            <div style="background:white;width:95%;max-width:1000px;max-height:90vh;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;">
                <div style="background:#2c3e50;color:white;padding:20px;display:flex;justify-content:space-between;align-items:center;">
                    <h2 style="margin:0;"><i class="fas fa-user-shield"></i> Panel de Administración - FIS</h2>
                    <button id="closeAdminPanel" style="background:none;border:none;color:white;font-size:24px;cursor:pointer;">×</button>
                </div>
                
                <div style="padding:20px;overflow-y:auto;">
                    <!-- Estadísticas -->
                    <div id="adminStats" style="background:#f8f9fa;padding:20px;border-radius:8px;margin-bottom:30px;">
                        <h3 style="color:#2c3e50;margin-top:0;"><i class="fas fa-chart-bar"></i> Estadísticas Generales</h3>
                        <p style="color:#666;">Cargando estadísticas...</p>
                    </div>
                    
                    <!-- Acciones rápidas -->
                    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:20px;margin-bottom:30px;">
                        <div style="background:#e3f2fd;padding:20px;border-radius:8px;text-align:center;cursor:pointer;" onclick="mostrarGestorUsuarios()">
                            <h3 style="color:#1976d2;margin:0 0 10px 0;"><i class="fas fa-users-cog fa-2x"></i></h3>
                            <p style="margin:0;font-weight:bold;">Gestión de Usuarios</p>
                            <p style="margin:5px 0 0 0;font-size:14px;color:#666;">Administrar usuarios y permisos</p>
                        </div>
                        
                        <div style="background:#e8f5e9;padding:20px;border-radius:8px;text-align:center;cursor:pointer;" onclick="mostrarGestorOrdenes()">
                            <h3 style="color:#388e3c;margin:0 0 10px 0;"><i class="fas fa-clipboard-list fa-2x"></i></h3>
                            <p style="margin:0;font-weight:bold;">Gestión de Órdenes</p>
                            <p style="margin:5px 0 0 0;font-size:14px;color:#666;">Ver y gestionar pedidos</p>
                        </div>
                        
                        <div style="background:#fff3e0;padding:20px;border-radius:8px;text-align:center;cursor:pointer;" onclick="actualizarProductosEnUI(JSON.parse(localStorage.getItem('fis-productos') || '[]'))">
                            <h3 style="color:#f57c00;margin:0 0 10px 0;"><i class="fas fa-boxes fa-2x"></i></h3>
                            <p style="margin:0;font-weight:bold;">Gestión de Productos</p>
                            <p style="margin:5px 0 0 0;font-size:14px;color:#666;">Administrar catálogo</p>
                        </div>
                        
                        <div style="background:#f3e5f5;padding:20px;border-radius:8px;text-align:center;cursor:pointer;" onclick="verReportes()">
                            <h3 style="color:#7b1fa2;margin:0 0 10px 0;"><i class="fas fa-chart-line fa-2x"></i></h3>
                            <p style="margin:0;font-weight:bold;">Reportes</p>
                            <p style="margin:5px 0 0 0;font-size:14px;color:#666;">Ver reportes y análisis</p>
                        </div>
                    </div>
                    
                    <!-- Acciones administrativas -->
                    <div style="background:#f8f9fa;padding:20px;border-radius:8px;margin-bottom:20px;">
                        <h3 style="color:#2c3e50;margin-top:0;"><i class="fas fa-tools"></i> Herramientas de Administración</h3>
                        
                        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:15px;">
                            <button onclick="actualizarProductosEnUI(JSON.parse(localStorage.getItem('fis-productos') || '[]'))" 
                                    style="background:#3498db;color:white;border:none;padding:10px 15px;border-radius:5px;cursor:pointer;">
                                <i class="fas fa-sync"></i> Recargar Productos
                            </button>
                            
                            <button onclick="vaciarCarrito();alert('Carrito vaciado')" 
                                    style="background:#e74c3c;color:white;border:none;padding:10px 15px;border-radius:5px;cursor:pointer;">
                                <i class="fas fa-trash"></i> Vaciar Carrito Global
                            </button>
                            
                            <button onclick="generarBackup()" 
                                    style="background:#2ecc71;color:white;border:none;padding:10px 15px;border-radius:5px;cursor:pointer;">
                                <i class="fas fa-download"></i> Generar Backup
                            </button>
                            
                            <button onclick="restaurarSistema()" 
                                    style="background:#f39c12;color:white;border:none;padding:10px 15px;border-radius:5px;cursor:pointer;">
                                <i class="fas fa-redo"></i> Restaurar Sistema
                            </button>
                        </div>
                    </div>
                    
                    <!-- Información del sistema -->
                    <div style="background:#e8f4fd;padding:15px;border-radius:8px;margin-top:20px;">
                        <h4 style="margin:0 0 10px 0;color:#1976d2;"><i class="fas fa-info-circle"></i> Información del Sistema</h4>
                        <p style="margin:0;font-size:14px;">
                            <strong>Usuario actual:</strong> ${usuario.name} (${usuario.email})<br>
                            <strong>Rol:</strong> Administrador<br>
                            <strong>Último acceso:</strong> ${new Date().toLocaleString()}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remover panel anterior si existe
    const existingPanel = document.getElementById('adminModal');
    if (existingPanel) {
        existingPanel.remove();
    }
    
    // Agregar nuevo panel
    document.body.insertAdjacentHTML('beforeend', adminPanelHTML);
    
    // Configurar evento para cerrar
    const closeBtn = document.getElementById('closeAdminPanel');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            const panel = document.getElementById('adminModal');
            if (panel) {
                panel.remove();
            }
        });
    }
    
    // Cerrar al hacer clic fuera
    const modal = document.getElementById('adminModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }
    
    // Cargar estadísticas
    setTimeout(cargarEstadisticas, 100);
}

function verReportes() {
    mostrarNotificacion('Módulo de reportes en desarrollo', 'info');
}

function generarBackup() {
    const backup = {
        productos: JSON.parse(localStorage.getItem('fis-productos') || '[]'),
        usuarios: JSON.parse(localStorage.getItem('fis-usuarios') || '[]'),
        ordenes: JSON.parse(localStorage.getItem('fis-ordenes') || '[]'),
        fecha: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fis-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    mostrarNotificacion('Backup generado exitosamente', 'success');
}

function restaurarSistema() {
    if (!confirm('¿Estás seguro de restaurar el sistema? Esto sobrescribirá todos los datos actuales.')) {
        return;
    }
    
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const backup = JSON.parse(event.target.result);
                
                if (backup.productos) localStorage.setItem('fis-productos', JSON.stringify(backup.productos));
                if (backup.usuarios) localStorage.setItem('fis-usuarios', JSON.stringify(backup.usuarios));
                if (backup.ordenes) localStorage.setItem('fis-ordenes', JSON.stringify(backup.ordenes));
                
                mostrarNotificacion('Sistema restaurado exitosamente', 'success');
                location.reload();
            } catch (error) {
                mostrarNotificacion('Error al restaurar backup: Archivo inválido', 'error');
            }
        };
        reader.readAsText(file);
    };
    
    input.click();
}

// ====================
// INICIALIZACIÓN
// ====================

document.addEventListener('DOMContentLoaded', async function() {
    console.log("✅ JavaScript de FIS completamente cargado y listo");
    console.log("🏭 FIS - Sistema Ferretería Industrial del Sur cargado");
    
    // Verificar si ya se inicializó (para evitar doble inicialización)
    if (sistemaInicializado) {
        console.log("⚠️  Sistema ya inicializado, evitando doble carga");
        return;
    }
    sistemaInicializado = true;
    
    // Verificar backend primero
    console.log("🔌 Verificando conexión con backend...");
    await verificarBackend();
    
    // Inicializar datos
    console.log("🔄 Inicializando sistema...");
    await inicializarDatos();
    
    // Cargar datos del localStorage
    cargarDatosLocalStorage();
    
    // Actualizar interfaz
    actualizarCarrito();
    actualizarUsuario();
    
    // Inicializar CarritoManager
    carritoManager = new CarritoManager();
    
    // Configurar eventos SOLO UNA VEZ
    configurarEventos();
    
    // Crear botón de acceso directo admin (solo desarrollo)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        crearBotonAccesoDirecto();
    }
    
    console.log("✅ Sistema inicializado completamente");
});

// ====================
// FUNCIONES DE CONEXIÓN API
// ====================

async function verificarBackend() {
    console.log("🔌 Verificando conexión con backend...");
    
    try {
        const response = await fetch(`${API_URL}/test`, {
            method: 'GET',
            mode: 'cors',
            headers: {
                'Accept': 'application/json'
            }
        });
        
        console.log("📊 Response status:", response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ Backend conectado:', data.message);
            backendDisponible = true;
            mostrarNotificacion('Backend conectado exitosamente', 'success');
            return true;
        } else {
            console.log('❌ Backend respondió con error:', response.status);
            backendDisponible = false;
            mostrarNotificacion('Backend temporalmente no disponible', 'warning');
            return false;
        }
    } catch (error) {
        console.log('⚠️  Backend no disponible:', error.message);
        backendDisponible = false;
        mostrarNotificacion('Usando modo offline', 'info');
        return false;
    }
}

// ====================
// OBJETO API UNIFICADO (SIMPLIFICADO)
// ====================

const API = {
    // Productos
    productos: {
        getAll: async () => {
            if (backendDisponible) {
                try {
                    console.log("📡 Solicitando productos al backend...");
                    const response = await fetch(`${API_URL}/productos`);
                    
                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}`);
                    }
                    
                    const data = await response.json();
                    console.log("📦 Respuesta del backend:", data);
                    
                    // Manejar diferentes estructuras de respuesta
                    let productosArray;
                    
                    if (Array.isArray(data)) {
                        productosArray = data;
                    } else if (data.data && Array.isArray(data.data)) {
                        productosArray = data.data;
                    } else if (data.productos && Array.isArray(data.productos)) {
                        productosArray = data.productos;
                    } else {
                        console.error("❌ Estructura de respuesta no reconocida:", data);
                        productosArray = [];
                    }
                    
                    console.log(`✅ ${productosArray.length} productos obtenidos del backend`);
                    
                    return { 
                        success: true, 
                        data: productosArray, 
                        count: productosArray.length
                    };
                    
                } catch (error) {
                    console.error("❌ Error obteniendo productos del backend:", error.message);
                    // Si falla, usar datos locales
                    const productos = JSON.parse(localStorage.getItem('fis-productos') || '[]');
                    console.log(`📱 Usando ${productos.length} productos de localStorage`);
                    return { 
                        success: false, 
                        data: productos, 
                        count: productos.length, 
                        error: error.message 
                    };
                }
            } else {
                // Usar datos locales si el backend no está disponible
                const productos = JSON.parse(localStorage.getItem('fis-productos') || '[]');
                console.log(`📱 Usando ${productos.length} productos de localStorage (modo offline)`);
                return { 
                    success: true, 
                    data: productos, 
                    count: productos.length 
                };
            }
        }
    },
    
    // Órdenes
    orders: {
        create: async (orderData) => {
            console.log("💾 Guardando orden en localStorage...");
            
            const nuevaOrden = {
                id: Date.now(),
                ...orderData,
                fecha: new Date().toISOString(),
                estado: 'pendiente',
                usuarioId: usuario ? usuario.id : null,
                usuarioNombre: usuario ? usuario.name : 'Cliente Anónimo',
                usuarioEmail: usuario ? usuario.email : 'anonimo@email.com'
            };
            
            let ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
            ordenes.push(nuevaOrden);
            localStorage.setItem('fis-ordenes', JSON.stringify(ordenes));
            
            console.log("✅ Orden guardada localmente:", nuevaOrden);
            return { success: true, data: nuevaOrden };
        },
        
        getAll: async () => {
            const ordenes = JSON.parse(localStorage.getItem('fis-ordenes') || '[]');
            console.log(`📋 Obteniendo ${ordenes.length} órdenes de localStorage`);
            return { success: true, data: ordenes, count: ordenes.length };
        }
    },
    
    // Usuarios
    users: {
        count: async () => {
            const usuarios = JSON.parse(localStorage.getItem('fis-usuarios') || '[]');
            console.log(`👥 ${usuarios.length} usuarios en el sistema`);
            return { success: true, count: usuarios.length };
        }
    }
};

// ====================
// FUNCIONES DE INICIALIZACIÓN
// ====================

async function inicializarDatos() {
    console.log("🔄 Inicializando sistema...");
    
    // Inicializar datos locales primero (siempre)
    inicializarDatosLocales();
    
    // Si backend está disponible, intentar cargar datos desde allí
    if (backendDisponible) {
        console.log("🌐 Intentando cargar datos del backend...");
        try {
            const response = await API.productos.getAll();
            
            if (response.success && response.data && response.data.length > 0) {
                console.log(`📦 ${response.data.length} productos cargados del backend`);
                
                // Guardar productos en localStorage
                localStorage.setItem('fis-productos', JSON.stringify(response.data));
                
                // Actualizar la UI con los productos
                actualizarProductosEnUI(response.data);
            } else {
                console.log("⚠️  Usando datos locales (backend vacío o error)");
                // Usar los datos locales ya inicializados
                cargarProductosDesdeLocalStorage();
            }
        } catch (error) {
            console.log("❌ Error cargando del backend, usando datos locales:", error.message);
            cargarProductosDesdeLocalStorage();
        }
    } else {
        console.log("📱 Usando localStorage (backend no disponible)");
        cargarProductosDesdeLocalStorage();
    }
}

function cargarProductosDesdeLocalStorage() {
    const productos = JSON.parse(localStorage.getItem('fis-productos') || '[]');
    console.log(`📦 ${productos.length} productos cargados de localStorage`);
    actualizarProductosEnUI(productos);
}

function inicializarDatosLocales() {
    console.log("💾 Inicializando datos locales...");
    
    // Inicializar usuarios si no existen
    let usuarios = JSON.parse(localStorage.getItem('fis-usuarios')) || [];
    
    // Verificar si existe el admin
    const adminExists = usuarios.some(u => u.email === ADMIN_DEFAULT.email);
    
    if (!adminExists) {
        usuarios.push(ADMIN_DEFAULT);
        localStorage.setItem('fis-usuarios', JSON.stringify(usuarios));
        console.log('✅ Usuario admin creado por defecto');
    }
    
    // Inicializar productos si no existen
    let productos = JSON.parse(localStorage.getItem('fis-productos')) || [];
    
    if (productos.length === 0) {
        productos = [
            {
                id: 1,
                nombre: 'Taladro Percutor Profesional',
                precio: 55990,
                categoria: 'Herramientas Eléctricas',
                descripcion: '1200W con mandril 13mm',
                stock: 15,
                imagen: './imagenes/productos/taladropercutor.png'
            },
            {
                id: 2,
                nombre: 'Set de Llaves Combinadas',
                precio: 18990,
                categoria: 'Herramientas Manuales',
                descripcion: '12 piezas 8-19mm, acero cromo vanadio',
                stock: 25,
                imagen: './imagenes/productos/setdellaves.jpg'
            },
            {
                id: 3,
                nombre: 'Kit de Seguridad',
                precio: 15990,
                categoria: 'Seguridad Industrial',
                descripcion: 'Cascos, guantes y lentes de Seguridad',
                stock: 30,
                imagen: './imagenes/productos/kitdeseguridad.jpg'
            },
            {
                id: 4,
                nombre: 'Cable Eléctrico 2x2.5mm',
                precio: 8990,
                categoria: 'Material Eléctrico',
                descripcion: 'Rollo de 100 metros, calidad industrial',
                stock: 20,
                imagen: './imagenes/productos/rollocable2x2.5mm.jpg'
            },
            {
                id: 5,
                nombre: 'Cemento Weber Super Pinguino x 25kg',
                precio: 58990,
                categoria: 'Materiales de Construcción',
                descripcion: 'Mortero a base de cemento blanco',
                stock: 10,
                imagen: './imagenes/productos/cemento.png'
            },
            {
                id: 6,
                nombre: 'Pintura de Poliuretano Industrial blanca mate. 20 litros',
                precio: 318990,
                categoria: 'Pinturas',
                descripcion: 'Pintura de Poliuretano Industrial blanca mate. 20 litros',
                stock: 5,
                imagen: './imagenes/productos/pintura.png'
            }
        ];
        
        localStorage.setItem('fis-productos', JSON.stringify(productos));
        console.log('✅ Productos de ejemplo creados');
    }
    
    // Inicializar órdenes si no existen (ejemplo)
    let ordenes = JSON.parse(localStorage.getItem('fis-ordenes')) || [];
    if (ordenes.length === 0) {
        const ejemploOrden = {
            id: 100001,
            usuarioId: 1,
            usuarioNombre: 'Cliente Ejemplo',
            usuarioEmail: 'cliente@ejemplo.com',
            productos: [
                { id: 1, nombre: 'Taladro Percutor Profesional', precio: 55990, cantidad: 1, subtotal: 55990 },
                { id: 2, nombre: 'Set de Llaves Combinadas', precio: 18990, cantidad: 2, subtotal: 37980 }
            ],
            fecha: new Date().toISOString(),
            total: 93970,
            estado: 'completado',
            metodoPago: 'tarjeta',
            direccion_envio: 'Calle Ejemplo 123'
        };
        ordenes.push(ejemploOrden);
        localStorage.setItem('fis-ordenes', JSON.stringify(ordenes));
        console.log('✅ Orden de ejemplo creada');
    }
}

function cargarDatosLocalStorage() {
    // Cargar carrito
    const carritoGuardado = localStorage.getItem('fis-carrito');
    if (carritoGuardado) {
        carrito = JSON.parse(carritoGuardado);
        console.log(`🛒 Carrito cargado: ${carrito.length} productos`);
    }
    
    // Cargar usuario
    const usuarioGuardado = localStorage.getItem('fis-usuario');
    if (usuarioGuardado) {
        usuario = JSON.parse(usuarioGuardado);
        console.log('✅ Usuario cargado:', usuario.name);
    }
}

// ====================
// FUNCIÓN PARA ACTUALIZAR PRODUCTOS EN UI
// ====================

function actualizarProductosEnUI(productos) {
    console.log("🎨 Actualizando UI con productos...");
    
    const productosContainer = document.getElementById('productos-container');
    if (!productosContainer) {
        console.error("❌ #productos-container no encontrado en el DOM");
        return;
    }
    
    // Limpiar el contenedor primero
    productosContainer.innerHTML = '';
    
    // Verificar si es un array
    let productosArray = productos;
    if (productos && typeof productos === 'object' && !Array.isArray(productos)) {
        // Intentar extraer array de diferentes estructuras
        if (productos.data && Array.isArray(productos.data)) {
            productosArray = productos.data;
        } else if (productos.productos && Array.isArray(productos.productos)) {
            productosArray = productos.productos;
        } else {
            productosArray = [];
        }
    }
    
    if (!Array.isArray(productosArray)) {
        console.error("❌ Los productos no son un array válido:", productosArray);
        productosArray = [];
    }
    
    console.log(`🖼️ Renderizando ${productosArray.length} productos`);
    
    // Si no hay productos, mostrar mensaje
    if (productosArray.length === 0) {
        productosContainer.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
                <i class="fas fa-box-open fa-3x"></i>
                <h3>No hay productos disponibles</h3>
                <p>Por favor, inténtalo más tarde.</p>
            </div>
        `;
        return;
    }
    
    // Crear las cards de productos
    productosArray.forEach(producto => {
        if (!producto) return;
        
        const nombre = producto.nombre || 'Producto sin nombre';
        const descripcion = producto.descripcion || 'Sin descripción disponible';
        const precio = producto.precio || 0;
        const categoria = producto.categoria || 'Sin categoría';
        const stock = producto.stock || 0;
        const imagen = producto.imagen || './imagenes/productos/default.jpg';
        const id = producto.id || producto._id || Date.now();
        
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        productCard.innerHTML = `
            <div class="product-card__image">
                <img src="${imagen}" 
                     alt="${nombre}"
                     onerror="this.src='./imagenes/productos/default.jpg'">
            </div>
            <div class="product-card__content">
                <h3 class="product-card__title">${nombre}</h3>
                <p class="product-card__description">${descripcion}</p>
                <div class="product-card__meta">
                    <span class="product-card__category">${categoria}</span>
                    <span class="product-card__stock">Stock: ${stock}</span>
                </div>
                <div class="product-card__footer">
                    <div class="product-card__price">$${precio.toLocaleString()}</div>
                    <button class="btn btn--primary add-to-cart"
                            data-id="${id}"
                            data-name="${nombre}"
                            data-price="${precio}">
                        <i class="fas fa-cart-plus"></i> Agregar
                    </button>
                </div>
            </div>
        `;
        
        productosContainer.appendChild(productCard);
    });
    
    // Re-configurar eventos para los nuevos botones
    configurarEventosProductos();
}

function configurarEventosProductos() {
    // Configurar eventos para los botones de agregar al carrito
    document.querySelectorAll('.add-to-cart').forEach(boton => {
        // Remover event listeners anteriores para evitar duplicados
        boton.replaceWith(boton.cloneNode(true));
    });
    
    // Agregar nuevos event listeners
    document.querySelectorAll('.add-to-cart').forEach(boton => {
        boton.addEventListener('click', function(e) {
            e.preventDefault();
            agregarAlCarrito(this);
        });
    });
}

// ====================
// FUNCIONES DEL CARRITO
// ====================

function agregarAlCarrito(boton) {
    const id = parseInt(boton.getAttribute('data-id'));
    const nombre = boton.getAttribute('data-name');
    const precio = parseFloat(boton.getAttribute('data-price'));
    
    console.log(`🛍️ Agregando producto al carrito: ${nombre} (ID: ${id})`);
    
    // Verificar stock
    const productos = JSON.parse(localStorage.getItem('fis-productos') || '[]');
    const producto = productos.find(p => p.id == id);
    
    if (producto && producto.stock <= 0) {
        mostrarNotificacion('Producto sin stock disponible', 'error');
        return;
    }
    
    // Buscar producto en el carrito
    const productoExistente = carrito.find(item => item.id === id);
    
    if (productoExistente) {
        // Verificar stock disponible
        if (producto && productoExistente.cantidad >= producto.stock) {
            mostrarNotificacion('No hay suficiente stock disponible', 'error');
            return;
        }
        
        // Si ya existe, aumentar cantidad
        productoExistente.cantidad += 1;
        productoExistente.subtotal = productoExistente.cantidad * productoExistente.precio;
    } else {
        // Si no existe, agregar nuevo producto
        const nuevoProducto = {
            id: id,
            nombre: nombre,
            precio: precio,
            cantidad: 1,
            subtotal: precio
        };
        carrito.push(nuevoProducto);
    }
    
    // Actualizar CarritoManager
    if (carritoManager) {
        carritoManager.carrito = carrito;
    }
    
    // Guardar en localStorage y actualizar
    guardarCarrito();
    actualizarCarrito();
    mostrarNotificacion(`"${nombre}" agregado al carrito`, 'success');
    
    // Animación del botón
    const originalHTML = boton.innerHTML;
    boton.innerHTML = '<i class="fas fa-check"></i> Agregado';
    boton.classList.add('added');
    
    setTimeout(() => {
        boton.innerHTML = originalHTML;
        boton.classList.remove('added');
    }, 1000);
}

function guardarCarrito() {
    localStorage.setItem('fis-carrito', JSON.stringify(carrito));
    // Actualizar CarritoManager
    if (carritoManager) {
        carritoManager.carrito = carrito;
        carritoManager.updateCartCount();
    }
}

function actualizarCarrito() {
    // Actualizar contador en el ícono
    const contadorCarrito = document.getElementById('cart-count');
    if (contadorCarrito) {
        const totalItems = carrito.reduce((total, item) => total + item.cantidad, 0);
        contadorCarrito.textContent = totalItems;
        contadorCarrito.style.display = totalItems > 0 ? 'block' : 'none';
    }
    
    // Actualizar CarritoManager
    if (carritoManager) {
        carritoManager.carrito = carrito;
        carritoManager.updateCartCount();
    }
    
    // Actualizar contenido del sidebar si está abierto
    if (document.querySelector('.cart-sidebar.active')) {
        actualizarContenidoCarrito();
    }
}

function actualizarContenidoCarrito() {
    const cartItems = document.getElementById('cart-items');
    const cartEmpty = document.getElementById('cart-empty');
    const cartCount = document.getElementById('cart-count');
    const cartTotal = document.getElementById('cart-total');
    
    if (carrito.length === 0) {
        // Mostrar carrito vacío
        if (cartEmpty) cartEmpty.style.display = 'block';
        if (cartItems) cartItems.innerHTML = '';
        if (cartCount) cartCount.textContent = '0';
        if (cartTotal) cartTotal.textContent = '$0';
    } else {
        // Ocultar mensaje de vacío
        if (cartEmpty) cartEmpty.style.display = 'none';
        
        // Calcular totales
        const totalItems = carrito.reduce((total, item) => total + item.cantidad, 0);
        const totalPrecio = carrito.reduce((total, item) => total + item.subtotal, 0);
        
        // Actualizar contadores
        if (cartCount) cartCount.textContent = totalItems.toString();
        if (cartTotal) cartTotal.textContent = `$${totalPrecio.toLocaleString()}`;
        
        // Mostrar productos
        if (cartItems) {
            cartItems.innerHTML = carrito.map(item => `
                <div class="cart-item" data-id="${item.id}">
                    <div class="cart-item__info">
                        <h4 class="cart-item__name">${item.nombre}</h4>
                        <p class="cart-item__price">$${item.precio.toLocaleString()} c/u</p>
                    </div>
                    <div class="cart-item__actions">
                        <div class="cart-item__quantity">
                            <button class="cart-item__btn" onclick="cambiarCantidad(${item.id}, -1)">-</button>
                            <span class="cart-item__count">${item.cantidad}</span>
                            <button class="cart-item__btn" onclick="cambiarCantidad(${item.id}, 1)">+</button>
                        </div>
                        <div class="cart-item__subtotal">$${item.subtotal.toLocaleString()}</div>
                        <button class="cart-item__remove" onclick="eliminarDelCarrito(${item.id})">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `).join('');
        }
    }
}

function cambiarCantidad(id, cambio) {
    const productoIndex = carrito.findIndex(item => item.id === id);
    
    if (productoIndex !== -1) {
        carrito[productoIndex].cantidad += cambio;
        
        // Si la cantidad es 0 o menos, eliminar producto
        if (carrito[productoIndex].cantidad <= 0) {
            carrito.splice(productoIndex, 1);
        } else {
            // Recalcular subtotal
            carrito[productoIndex].subtotal = carrito[productoIndex].cantidad * carrito[productoIndex].precio;
        }
        
        guardarCarrito();
        actualizarCarrito();
    }
}

function eliminarDelCarrito(id) {
    carrito = carrito.filter(item => item.id !== id);
    guardarCarrito();
    actualizarCarrito();
    mostrarNotificacion('Producto eliminado del carrito', 'info');
}

function vaciarCarrito() {
    if (carrito.length === 0) return;
    
    if (confirm('¿Estás seguro de vaciar el carrito?')) {
        carrito = [];
        guardarCarrito();
        actualizarCarrito();
        mostrarNotificacion('Carrito vaciado', 'info');
    }
}

function abrirCarrito() {
    // Actualizar contenido antes de mostrar
    actualizarContenidoCarrito();
    
    // Mostrar sidebar
    document.getElementById('overlay').classList.add('active');
    document.getElementById('cart-sidebar').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function cerrarCarrito() {
    document.getElementById('overlay').classList.remove('active');
    document.getElementById('cart-sidebar').classList.remove('active');
    document.body.style.overflow = 'auto';
}

// ====================
// FUNCIÓN DE PROCESAR COMPRA (FINALIZAR COMPRA)
// ====================

function procesarCompra() {
    console.log("🛒 Procesando compra...");
    
    if (!carritoManager) {
        console.error("❌ CarritoManager no inicializado");
        carritoManager = new CarritoManager();
    }
    
    if (carrito.length === 0) {
        mostrarNotificacion('Tu carrito está vacío', 'error');
        return;
    }
    
    if (!usuario) {
        mostrarNotificacion('Debes iniciar sesión para completar la compra', 'error');
        abrirLogin();
        return;
    }
    
    // Usar el CarritoManager para mostrar el modal de pago
    carritoManager.showPaymentModal();
}

// ====================
// CONFIGURACIÓN DE EVENTOS
// ====================

function configurarEventos() {
    console.log("⚙️ Configurando eventos...");
    
    // Eventos del carrito
    const iconoCarrito = document.getElementById('cart__icon');
    if (iconoCarrito) {
        iconoCarrito.addEventListener('click', abrirCarrito);
    }
    
    const botonCerrarCarrito = document.getElementById('close-cart');
    if (botonCerrarCarrito) {
        botonCerrarCarrito.addEventListener('click', cerrarCarrito);
    }
    
    const botonVaciarCarrito = document.getElementById('clear-cart-btn');
    if (botonVaciarCarrito) {
        botonVaciarCarrito.addEventListener('click', vaciarCarrito);
    }
    
    // Eventos del overlay del carrito
    const overlay = document.getElementById('overlay');
    if (overlay) {
        overlay.addEventListener('click', cerrarCarrito);
    }
    
    // Evento de checkout (FINALIZAR COMPRA)
    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) {
        console.log("✅ Configurando evento para checkout-btn");
        checkoutBtn.addEventListener('click', procesarCompra);
    }
    
    // Evento de checkout en el sidebar (por si hay otro botón)
    const cartCheckoutBtn = document.getElementById('cartCheckoutBtn');
    if (cartCheckoutBtn) {
        cartCheckoutBtn.addEventListener('click', procesarCompra);
    }
    
    // Eventos del modal de pago
    const closePaymentModal = document.getElementById('close-payment');
    const cancelPaymentBtn = document.getElementById('cancelPayment');
    const paymentForm = document.getElementById('paymentForm');
    const paymentModal = document.getElementById('paymentModal');
    
    if (closePaymentModal) {
        closePaymentModal.addEventListener('click', () => {
            if (carritoManager) carritoManager.hidePaymentModal();
        });
    }
    
    if (cancelPaymentBtn) {
        cancelPaymentBtn.addEventListener('click', () => {
            if (carritoManager) carritoManager.hidePaymentModal();
        });
    }
    
    if (paymentForm) {
        paymentForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (carritoManager) carritoManager.confirmPurchase();
        });
    }
    
    if (paymentModal) {
        paymentModal.addEventListener('click', (e) => {
            if (e.target === paymentModal || e.target.id === 'payment-overlay') {
                if (carritoManager) carritoManager.hidePaymentModal();
            }
        });
    }
    
    // Configurar eventos de métodos de pago (selección visual)
    document.querySelectorAll('.payment-method').forEach(method => {
        method.addEventListener('click', function() {
            // Remover clase active de todos
            document.querySelectorAll('.payment-method').forEach(m => {
                m.classList.remove('active');
            });
            
            // Agregar clase active al seleccionado
            this.classList.add('active');
            
            // Marcar el radio button correspondiente
            const radioInput = this.querySelector('input[type="radio"]');
            if (radioInput) {
                radioInput.checked = true;
            }
        });
    });
    
    // Eventos de usuario
    const loginBtn = document.getElementById('login-btn');
    if (loginBtn) {
        loginBtn.addEventListener('click', abrirLogin);
    }
    
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', cerrarSesion);
    }
    
    const adminPanelBtn = document.getElementById('admin-panel-btn');
    if (adminPanelBtn) {
        adminPanelBtn.addEventListener('click', mostrarPanelAdmin);
    }
    
    console.log("✅ Eventos configurados correctamente");
}

// ====================
// FUNCIONES AUXILIARES
// ====================

function mostrarNotificacion(mensaje, tipo = 'success') {
    // Eliminar notificaciones anteriores
    document.querySelectorAll('.notification').forEach(notif => notif.remove());
    
    const iconos = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        info: 'fa-info-circle',
        warning: 'fa-exclamation-triangle'
    };
    
    const notificacion = document.createElement('div');
    notificacion.className = `notification notification--${tipo}`;
    notificacion.innerHTML = `
        <i class="fas ${iconos[tipo]}"></i>
        <span>${mensaje}</span>
    `;
    
    document.body.appendChild(notificacion);
    
    // Mostrar con animación
    setTimeout(() => {
        notificacion.classList.add('show');
    }, 10);
    
    // Ocultar después de 3 segundos
    setTimeout(() => {
        notificacion.classList.remove('show');
        setTimeout(() => {
            if (notificacion.parentNode) {
                document.body.removeChild(notificacion);
            }
        }, 300);
    }, 3000);
}

function crearBotonAccesoDirecto() {
    const adminBtn = document.createElement('button');
    adminBtn.id = 'admin-access-btn';
    adminBtn.innerHTML = '<i class="fas fa-user-secret"></i>';
    adminBtn.title = 'Acceso directo Admin (solo desarrollo)';
    
    adminBtn.style.position = 'fixed';
    adminBtn.style.bottom = '20px';
    adminBtn.style.right = '20px';
    adminBtn.style.zIndex = '1000';
    adminBtn.style.width = '50px';
    adminBtn.style.height = '50px';
    adminBtn.style.borderRadius = '50%';
    adminBtn.style.backgroundColor = '#dc3545';
    adminBtn.style.color = 'white';
    adminBtn.style.border = 'none';
    adminBtn.style.cursor = 'pointer';
    adminBtn.style.fontSize = '20px';
    adminBtn.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
    adminBtn.style.transition = 'transform 0.3s';
    
    adminBtn.addEventListener('mouseover', function() {
        this.style.transform = 'scale(1.1)';
    });
    
    adminBtn.addEventListener('mouseout', function() {
        this.style.transform = 'scale(1)';
    });
    
    adminBtn.addEventListener('click', function() {
        // Establecer usuario como admin
        usuario = ADMIN_DEFAULT;
        localStorage.setItem('fis-usuario', JSON.stringify(usuario));
        actualizarUsuario();
        
        // Actualizar CarritoManager
        if (carritoManager) {
            carritoManager.userId = usuario.id;
        }
        
        // Mostrar panel de administración
        setTimeout(() => {
            mostrarPanelAdmin();
        }, 100);
        
        mostrarNotificacion('Acceso directo al panel de administración', 'info');
    });
    
    document.body.appendChild(adminBtn);
}

// ====================
// DECLARACIONES GLOBALES
// ====================

// Usuario y autenticación
window.actualizarUsuario = actualizarUsuario;
window.abrirLogin = abrirLogin;
window.cerrarSesion = cerrarSesion;
window.mostrarPanelAdmin = mostrarPanelAdmin;
window.mostrarLogin = mostrarLogin;
window.mostrarRegistro = mostrarRegistro;
window.iniciarSesion = iniciarSesion;
window.registrarUsuario = registrarUsuario;

// Funciones de administración
window.cargarEstadisticas = cargarEstadisticas;
window.cargarOrdenesCompletas = cargarOrdenesCompletas;
window.cargarOrdenesRecientes = cargarOrdenesRecientes;
window.mostrarGestorUsuarios = mostrarGestorUsuarios;
window.mostrarGestorOrdenes = mostrarGestorOrdenes;
window.mostrarFormularioCrearUsuario = mostrarFormularioCrearUsuario;
window.crearNuevoUsuario = crearNuevoUsuario;
window.cargarTablaUsuarios = cargarTablaUsuarios;
window.editarUsuario = editarUsuario;
window.guardarEdicionUsuario = guardarEdicionUsuario;
window.eliminarUsuario = eliminarUsuario;
window.cargarTablaOrdenes = cargarTablaOrdenes;
window.filtrarOrdenes = filtrarOrdenes;
window.verDetalleOrden = verDetalleOrden;
window.cambiarEstadoOrden = cambiarEstadoOrden;
window.obtenerBadgeEstado = obtenerBadgeEstado;
window.verReportes = verReportes;
window.generarBackup = generarBackup;
window.restaurarSistema = restaurarSistema;

// Carrito
window.agregarAlCarrito = agregarAlCarrito;
window.cambiarCantidad = cambiarCantidad;
window.eliminarDelCarrito = eliminarDelCarrito;
window.vaciarCarrito = vaciarCarrito;
window.abrirCarrito = abrirCarrito;
window.cerrarCarrito = cerrarCarrito;
window.procesarCompra = procesarCompra;
window.actualizarCarrito = actualizarCarrito;
window.actualizarContenidoCarrito = actualizarContenidoCarrito;
window.guardarCarrito = guardarCarrito;

// Utilidades
window.mostrarNotificacion = mostrarNotificacion;

console.log("✅ JavaScript de FIS completamente cargado y listo");