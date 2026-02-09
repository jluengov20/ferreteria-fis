// js/pagos.js - Sistema de Gestión de Pagos

class PaymentSystem {
    constructor() {
        this.cart = JSON.parse(localStorage.getItem('carrito')) || [];
        this.userId = localStorage.getItem('userId') || 1; // Usuario por defecto
        this.selectedMethod = 'efectivo';
        
        this.init();
    }
    
    init() {
        // Configurar eventos del modal de pago
        this.setupEventListeners();
        
        // Cargar productos del backend
        this.loadProductosFromBackend();
    }
    
    setupEventListeners() {
        // Botón de finalizar compra
        const checkoutBtn = document.getElementById('checkout-btn');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', () => this.openPaymentModal());
        }
        
        // Cerrar modal de pago
        const closePayment = document.getElementById('close-payment');
        if (closePayment) {
            closePayment.addEventListener('click', () => this.closePaymentModal());
        }
        
        const cancelPayment = document.getElementById('cancel-payment');
        if (cancelPayment) {
            cancelPayment.addEventListener('click', () => this.closePaymentModal());
        }
        
        // Métodos de pago
        const paymentMethods = document.querySelectorAll('.payment-method');
        paymentMethods.forEach(method => {
            method.addEventListener('click', (e) => this.selectPaymentMethod(e));
        });
        
        // Formulario de pago
        const paymentForm = document.getElementById('payment-form');
        if (paymentForm) {
            paymentForm.addEventListener('submit', (e) => this.processPayment(e));
        }
    }
    
    openPaymentModal() {
        // Verificar que el carrito no esté vacío
        if (this.cart.length === 0) {
            alert('Tu carrito está vacío. Agrega productos antes de pagar.');
            return;
        }
        
        // Cargar resumen en el modal
        this.loadPaymentSummary();
        
        // Mostrar modal
        document.getElementById('payment-modal').style.display = 'block';
        
        // Ocultar mensajes anteriores
        this.hideMessage();
    }
    
    closePaymentModal() {
        document.getElementById('payment-modal').style.display = 'none';
    }
    
    loadPaymentSummary() {
        const paymentItems = document.getElementById('payment-items');
        const paymentTotal = document.getElementById('payment-total');
        
        if (!paymentItems || !paymentTotal) return;
        
        let total = 0;
        paymentItems.innerHTML = '';
        
        this.cart.forEach(item => {
            const subtotal = item.precio * item.cantidad;
            total += subtotal;
            
            const itemDiv = document.createElement('div');
            itemDiv.className = 'payment-item';
            itemDiv.innerHTML = `
                <div class="payment-item__info">
                    <strong>${item.nombre}</strong>
                    <div>Cantidad: ${item.cantidad}</div>
                </div>
                <div class="payment-item__price">$${subtotal.toLocaleString()}</div>
            `;
            paymentItems.appendChild(itemDiv);
        });
        
        paymentTotal.textContent = `$${total.toLocaleString()}`;
        
        // Seleccionar método por defecto
        this.selectPaymentMethod({ target: document.querySelector('.payment-method') });
    }
    
    selectPaymentMethod(event) {
        // Remover clase activa de todos los métodos
        document.querySelectorAll('.payment-method').forEach(method => {
            method.classList.remove('active');
        });
        
        // Agregar clase activa al método seleccionado
        const selected = event.currentTarget || event.target.closest('.payment-method');
        selected.classList.add('active');
        
        // Guardar método seleccionado
        this.selectedMethod = selected.dataset.method;
        document.getElementById('selected-payment-method').value = this.selectedMethod;
    }
    
    async processPayment(event) {
        event.preventDefault();
        
        // Obtener datos del formulario
        const shippingName = document.getElementById('shipping-name').value.trim();
        const shippingAddress = document.getElementById('shipping-address').value.trim();
        const shippingPhone = document.getElementById('shipping-phone').value.trim();
        
        // Validar campos
        if (!shippingName || !shippingAddress || !shippingPhone) {
            this.showMessage('Por favor completa todos los campos requeridos.', 'error');
            return;
        }
        
        // Validar teléfono
        const phoneRegex = /^[0-9\s\-\+\(\)]{8,20}$/;
        if (!phoneRegex.test(shippingPhone)) {
            this.showMessage('Por favor ingresa un número de teléfono válido.', 'error');
            return;
        }
        
        // Deshabilitar botón de confirmar
        const confirmBtn = document.getElementById('confirm-purchase');
        const originalText = confirmBtn.innerHTML;
        confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Procesando...';
        confirmBtn.disabled = true;
        
        try {
            // Preparar datos para enviar al backend
            const orderData = {
                userId: this.userId,
                items: this.cart.map(item => ({
                    productId: item.id,
                    cantidad: item.cantidad
                })),
                metodoPago: this.selectedMethod,
                direccion: shippingAddress,
                nombreCliente: shippingName,
                telefono: shippingPhone
            };
            
            // Enviar al backend
            const response = await fetch('http://localhost:5000/api/orders/create', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(orderData)
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                // ÉXITO: Limpiar carrito y mostrar mensaje
                this.cart = [];
                localStorage.setItem('carrito', JSON.stringify(this.cart));
                this.updateCartCount();
                
                this.showMessage(
                    `✅ ¡Compra exitosa!<br>
                    Número de orden: <strong>${result.orderId}</strong><br>
                    Total pagado: <strong>$${result.total.toLocaleString()}</strong><br>
                    Método: <strong>${this.selectedMethod}</strong>`,
                    'success'
                );
                
                // Actualizar productos (stock cambió)
                this.loadProductsFromBackend();
                
                // Cerrar modal después de 5 segundos
                setTimeout(() => {
                    this.closePaymentModal();
                    // Opcional: Redirigir a página de agradecimiento
                    // window.location.href = 'gracias.html';
                }, 5000);
                
            } else {
                // ERROR del backend
                this.showMessage(`❌ Error: ${result.error || result.details}`, 'error');
            }
            
        } catch (error) {
            console.error('Error al procesar pago:', error);
            this.showMessage('❌ Error de conexión con el servidor. Intenta nuevamente.', 'error');
        } finally {
            // Restaurar botón
            confirmBtn.innerHTML = originalText;
            confirmBtn.disabled = false;
        }
    }
    
    showMessage(text, type = 'info') {
        const messageDiv = document.getElementById('payment-message');
        messageDiv.innerHTML = text;
        messageDiv.className = `payment-message ${type}`;
        messageDiv.style.display = 'block';
        
        // Hacer scroll al mensaje
        messageDiv.scrollIntoView({ behavior: 'smooth' });
    }
    
    hideMessage() {
        const messageDiv = document.getElementById('payment-message');
        messageDiv.style.display = 'none';
    }
    
    updateCartCount() {
        const count = this.cart.reduce((total, item) => total + item.cantidad, 0);
        const cartCounts = document.querySelectorAll('.cart__count, #cart-count');
        cartCounts.forEach(element => {
            element.textContent = count;
        });
        
        // Actualizar carrito en el sidebar
        this.updateCartSidebar();
    }
    
    updateCartSidebar() {
        const cartItems = document.getElementById('cart-items');
        const cartEmpty = document.getElementById('cart-empty');
        const cartTotal = document.getElementById('cart-total');
        
        if (this.cart.length === 0) {
            cartEmpty.style.display = 'block';
            cartItems.innerHTML = '';
            cartTotal.textContent = '$0';
            return;
        }
        
        cartEmpty.style.display = 'none';
        
        let total = 0;
        cartItems.innerHTML = '';
        
        this.cart.forEach(item => {
            const subtotal = item.precio * item.cantidad;
            total += subtotal;
            
            const itemDiv = document.createElement('div');
            itemDiv.className = 'cart-item';
            itemDiv.innerHTML = `
                <div class="cart-item__info">
                    <div class="cart-item__name">${item.nombre}</div>
                    <div class="cart-item__price">$${item.precio.toLocaleString()} c/u</div>
                </div>
                <div class="cart-item__actions">
                    <div class="cart-item__quantity">
                        <button class="cart-item__decrease" data-id="${item.id}">-</button>
                        <span class="cart-item__count">${item.cantidad}</span>
                        <button class="cart-item__increase" data-id="${item.id}">+</button>
                    </div>
                    <div class="cart-item__subtotal">$${subtotal.toLocaleString()}</div>
                    <button class="cart-item__remove" data-id="${item.id}">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            cartItems.appendChild(itemDiv);
        });
        
        cartTotal.textContent = `$${total.toLocaleString()}`;
    }
    
    async loadProductosFromBackend() {
        const productosContainer = document.getElementById('productos-dinamicos');
        
        if (!productosContainer) return;
        
        try {
            const response = await fetch('http://localhost:5000/api/productos');
            
            if (!response.ok) {
                throw new Error(`Error ${response.status}: ${response.statusText}`);
            }
            
            const productos = await response.json();
            
            // Renderizar productos
            this.renderProductos(productos);
            
        } catch (error) {
            console.error('Error al cargar productos:', error);
            productosContainer.innerHTML = `
                <div class="error">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>Error al cargar productos: ${error.message}</p>
                    <button class="btn btn--primary" onclick="location.reload()">Reintentar</button>
                </div>
            `;
        }
    }
    
    renderProductos(productos) {
        const productosContainer = document.getElementById('productos-dinamicos');
        
        if (productos.length === 0) {
            productosContainer.innerHTML = `
                <div class="loading">
                    <i class="fas fa-box-open"></i>
                    <p>No hay productos disponibles</p>
                </div>
            `;
            return;
        }
        
        productosContainer.innerHTML = '';
        
        productos.forEach(producto => {
            const productCard = document.createElement('div');
            productCard.className = 'product-card';
            
            // Verificar si hay stock
            const sinStock = producto.stock <= 0;
            const botonTexto = sinStock ? 'Sin Stock' : 'Agregar al Carrito';
            const botonClase = sinStock ? 'btn btn--disabled' : 'btn add-to-cart';
            
            productCard.innerHTML = `
                <div class="product-card__image">
                    <img src="${producto.imagen || './imagenes/productos/default.jpg'}" 
                         alt="${producto.nombre}" 
                         width="280" height="200"/>
                    ${producto.destacado ? '<span class="product-card__tag">Destacado</span>' : ''}
                    ${sinStock ? '<span class="product-card__tag product-card__tag--stock">Sin Stock</span>' : ''}
                </div>
                <div class="product-card__content">
                    <div class="product-card__category">${producto.categoria || 'General'}</div>
                    <h3 class="product-card__name">${producto.nombre}</h3>
                    <p class="product-card__description">${producto.descripcion || ''}</p>
                    <div class="product-card__price">$${Number(producto.precio).toLocaleString()}</div>
                    ${producto.stock !== undefined ? 
                        `<div class="product-card__stock">Stock: ${producto.stock} unidades</div>` : ''}
                    <div class="product-card__actions">
                        <button class="${botonClase}" 
                                data-id="${producto.id}" 
                                data-name="${producto.nombre}" 
                                data-price="${producto.precio}"
                                ${sinStock ? 'disabled' : ''}>
                            <i class="fas fa-cart-plus"></i> ${botonTexto}
                        </button>
                    </div>  
                </div>
            `;
            
            productosContainer.appendChild(productCard);
        });
        
        // Agregar eventos a los botones de agregar al carrito
        this.addCartEventListeners();
    }
    
    addCartEventListeners() {
        const addToCartButtons = document.querySelectorAll('.add-to-cart:not(.btn--disabled)');
        
        addToCartButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const id = e.currentTarget.dataset.id;
                const name = e.currentTarget.dataset.name;
                const price = parseFloat(e.currentTarget.dataset.price);
                
                // Verificar si el producto ya está en el carrito
                const existingItem = this.cart.find(item => item.id === id);
                
                if (existingItem) {
                    existingItem.cantidad += 1;
                } else {
                    this.cart.push({
                        id: id,
                        nombre: name,
                        precio: price,
                        cantidad: 1
                    });
                }
                
                // Guardar en localStorage
                localStorage.setItem('carrito', JSON.stringify(this.cart));
                
                // Actualizar interfaz
                this.updateCartCount();
                
                // Mostrar notificación
                this.showNotification(`${name} agregado al carrito`);
            });
        });
    }
    
    showNotification(message) {
        // Crear notificación temporal
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.innerHTML = `
            <div class="notification__content">
                <i class="fas fa-check-circle"></i>
                <span>${message}</span>
            </div>
        `;
        
        // Estilos para la notificación
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #2ecc71;
            color: white;
            padding: 15px 20px;
            border-radius: 5px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 10001;
            animation: slideIn 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        // Remover después de 3 segundos
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.paymentSystem = new PaymentSystem();
});