const socket = io();
const roomsList = document.getElementById('rooms-list');
const createBtn = document.getElementById('create-room-btn');
const roomNameInput = document.getElementById('room-name');
const lobbyStatus = document.getElementById('lobby-status');

// 1. Recibir la lista de salas en tiempo real
socket.on('actualizarSalas', (salas) => {
    roomsList.innerHTML = '';
    const nombresDeSalas = Object.keys(salas);

    if (nombresDeSalas.length === 0) {
        roomsList.innerHTML = '<p style="text-align:center; color: #888; font-weight: bold; margin-top: 40px;">No hay salas activas.<br>¡Crea una para invitar a alguien!</p>';
        return;
    }

    nombresDeSalas.forEach(nombre => {
        const sala = salas[nombre];
        const div = document.createElement('div');
        div.style = 'display: flex; justify-content: space-between; padding: 10px; border-bottom: 2px dashed #eee; align-items: center;';
        
        // Si la sala tiene 2 jugadores, deshabilitar el botón
        const estaLlena = sala.jugadores >= 2;
        
        div.innerHTML = `
            <strong style="font-size: 14px; color: #333;">${nombre.toUpperCase()}</strong> 
            <span style="font-size: 12px; color: ${estaLlena ? '#e74c3c' : '#2ecc71'}; font-weight: bold;">
              ${sala.jugadores} / 2 JUGADORES
            </span>
            <button class="battle-btn" style="background: ${estaLlena ? '#95a5a6' : '#3498db'}; color: white; padding: 5px 15px;" ${estaLlena ? 'disabled' : ''}>
              ${estaLlena ? 'LLENA' : 'ENTRAR'}
            </button>
        `;
        
        if (!estaLlena) {
            div.querySelector('button').onclick = () => unirseASala(nombre);
        }
        roomsList.appendChild(div);
    });
});

// 2. Función para unirse a una sala
function unirseASala(nombre) {
    lobbyStatus.textContent = `Uniéndose a la sala: ${nombre}...`;
    socket.emit('unirseSala', nombre);
}

// 3. Crear una nueva sala
createBtn.addEventListener('click', () => {
    const nombre = roomNameInput.value.trim();
    if (nombre !== '') {
        unirseASala(nombre);
    } else {
        alert('¡Escribe un nombre para la sala primero!');
    }
});

// 4. Esperar a que entre el rival
socket.on('esperandoRival', () => {
    roomsList.innerHTML = `
        <div style="text-align: center; padding: 20px;">
            <h3 style="color: #d35400; margin-bottom: 5px;">⏳ ESPERANDO RIVAL...</h3>
            <p style="font-size: 12px; color: #666;">Dile a tu oponente que busque tu sala en su dispositivo y se una.</p>
        </div>
    `;
    createBtn.disabled = true;
    roomNameInput.disabled = true;
});

// 5. ¡Sala llena, vamos a pelear!
socket.on('iniciarPartidaMulti', (nombreSala) => {
    // Guardamos el nombre exacto de la sala en la memoria para que battle.js sepa a dónde mandar los golpes
    localStorage.setItem('multiplayerRoom', nombreSala);
    window.location.href = 'battle.html'; // Saltamos a la arena
});