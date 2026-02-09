// CONFIGURACIÓN API - TEMPORAL PARA DEBUG
const API_URL = 'http://localhost:5000/api';

// En la función verificarBackend, usa esto:
async function verificarBackend() {
    console.log("Intentando conectar a:", API_URL + '/test');
    
    try {
        const response = await fetch(`${API_URL}/test`, {
            method: 'GET',
            mode: 'cors', // Forzar modo CORS
            headers: {
                'Accept': 'application/json'
            }
        });
        
        console.log("Response status:", response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ Backend conectado:', data.message);
            backendDisponible = true;
            return true;
        } else {
            console.log('❌ Backend respondió con error:', response.status);
            backendDisponible = false;
            return false;
        }
    } catch (error) {
        console.log('⚠️  Backend no disponible:', error.message);
        console.log('Error completo:', error);
        backendDisponible = false;
        return false;
    }
}