class CarritoManager {
    constructor() {
        this.carrito = JSON.parse(localStorage.getItem('carrito')) || [];
        this.userId = 1; // Por ahora usuario fijo. Luego puedes tomar del login
    }
    
    // Mostrar modal de pago
    showPaymentModal() {
        if (this.carrito.length === 0) {
            alert('Tu carrito está vacío');
            return;
        }
        
        this.renderOrderSummary();
        document.getElementById('paymentModal').style.display = 'flex';
    }
    
    // Renderizar resumen de la compra
    renderOrderSummary() {
        const orderItems = document.getElementById('orderItems');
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
        
        document.getElementById('orderTotal').textContent = `$${total.toLocaleString()}`;
    }
    
    // Confirmar compra
    async confirmPurchase() {
        const metodoPago = document.querySelector('input[name="paymentMethod"]:checked').value;
        const direccion = document.getElementById('shippingAddress').value.trim();
        
        // Validar dirección
        if (!direccion) {
            this.showMessage('Por favor ingresa tu dirección de envío', 'error');
            return;
        }
        
        // Preparar datos para enviar al backend
        const orderData = {
            userId: this.userId,
            items: this.carrito.map(item => ({
                productId: item.id,
                cantidad: item.cantidad
            })),
            metodoPago: metodoPago,
            direccion: direccion
        };
        
        // Mostrar carga
        const confirmBtn = document.getElementById('confirmPurchase');
        const originalText = confirmBtn.textContent;
        confirmBtn.textContent = 'Procesando...';
        confirmBtn.disabled = true;
        
        try {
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
                this.carrito = [];
                localStorage.setItem('carrito', JSON.stringify(this.carrito));
                this.updateCartCount();
                
                this.showMessage(
                    `¡Compra exitosa! Número de orden: ${result.orderId}. Total: $${result.total.toLocaleString()}`,
                    'success'
                );
                
                // Cerrar modal después de 3 segundos
                setTimeout(() => {
                    this.hidePaymentModal();
                    // Redirigir a historial o página principal
                    window.location.href = 'index.html';
                }, 3000);
                
            } else {
                // ERROR del backend
                this.showMessage(`Error: ${result.error || result.details}`, 'error');
            }
            
        } catch (error) {
            console.error('Error al confirmar compra:', error);
            this.showMessage('Error de conexión con el servidor', 'error');
        } finally {
            // Restaurar botón
            confirmBtn.textContent = originalText;
            confirmBtn.disabled = false;
        }
    }
    
    // Mostrar mensajes
    showMessage(text, type = 'info') {
        const messageDiv = document.getElementById('paymentMessage');
        messageDiv.textContent = text;
        messageDiv.className = `message ${type}`;
        messageDiv.style.display = 'block';
    }
    
    // Ocultar modal
    hidePaymentModal() {
        document.getElementById('paymentModal').style.display = 'none';
        document.getElementById('paymentMessage').style.display = 'none';
    }
    
    // Actualizar contador del carrito
    updateCartCount() {
        const count = this.carrito.reduce((total, item) => total + item.cantidad, 0);
        const cartCount = document.getElementById('cart-count');
        if (cartCount) {
            cartCount.textContent = count;
        }
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    const carritoManager = new CarritoManager();
    
    // Botón para abrir modal de pago
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', () => carritoManager.showPaymentModal());
    }
    
    // También puedes agregar un botón en el carrito
    const cartModalCheckoutBtn = document.getElementById('cartCheckoutBtn');
    if (cartModalCheckoutBtn) {
        cartModalCheckoutBtn.addEventListener('click', () => carritoManager.showPaymentModal());
    }
    
    // Cerrar modal
    const closeModal = document.querySelector('.close-modal');
    if (closeModal) {
        closeModal.addEventListener('click', () => carritoManager.hidePaymentModal());
    }
    
    const cancelPaymentBtn = document.getElementById('cancelPayment');
    if (cancelPaymentBtn) {
        cancelPaymentBtn.addEventListener('click', () => carritoManager.hidePaymentModal());
    }
    
    // Enviar formulario
    const paymentForm = document.getElementById('paymentForm');
    if (paymentForm) {
        paymentForm.addEventListener('submit', (e) => {
            e.preventDefault();
            carritoManager.confirmPurchase();
        });
    }
    
    // También cerrar modal al hacer clic fuera
    const modal = document.getElementById('paymentModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                carritoManager.hidePaymentModal();
            }
        });
    }
});