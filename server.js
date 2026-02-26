const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'pokedex', 'pokedex-esmeralda')));

let salas = {}; 

io.on('connection', (socket) => {
    socket.emit('actualizarSalas', salas);

    socket.on('unirseSala', (nombreSala) => {
        if (!salas[nombreSala]) {
            // ✨ NUEVO: La bandera de estado "enBatalla"
            salas[nombreSala] = { jugadores: 0, equipos: {}, enBatalla: false };
        }

        if (salas[nombreSala].jugadores >= 2) return socket.emit('salaLlena');

        socket.join(nombreSala);
        salas[nombreSala].jugadores++;
        socket.salaActual = nombreSala; 
        io.emit('actualizarSalas', salas);

        if (salas[nombreSala].jugadores === 2) {
            io.to(nombreSala).emit('iniciarPartidaMulti', nombreSala);
        } else {
            socket.emit('esperandoRival');
        }
    });

    socket.on('estoyListo', (data) => {
        const { sala, equipo } = data;
        if (!salas[sala]) salas[sala] = { jugadores: 0, equipos: {}, enBatalla: false };
        
        socket.join(sala);
        socket.salaActual = sala;
        salas[sala].equipos[socket.id] = equipo;
        salas[sala].jugadores = Object.keys(salas[sala].equipos).length;
        
        const idsJugadores = Object.keys(salas[sala].equipos);
        if (idsJugadores.length === 2) {
            // ✨ NUEVO: ¡Los dos llegaron! Cerramos las puertas de la arena.
            salas[sala].enBatalla = true; 

            const idJugador1 = idsJugadores[0];
            const idJugador2 = idsJugadores[1];
            io.to(idJugador1).emit('arrancarBatalla', { equipoRival: salas[sala].equipos[idJugador2], miTurno: true });
            io.to(idJugador2).emit('arrancarBatalla', { equipoRival: salas[sala].equipos[idJugador1], miTurno: false });
        }
    });

    socket.on('enviarAtaque', (data) => {
        const { sala, ataque } = data;
        io.to(sala).emit('recibirAtaque', { idAtacante: socket.id, ataque: ataque });
    });

    socket.on('cambiarPokemon', (data) => {
        const { sala, index } = data;
        socket.to(sala).emit('rivalCambioPokemon', index);
    });

    // ✨ EL PARCHE MAESTRO ANTI-ABANDONOS
    socket.on('disconnect', () => {
        const sala = socket.salaActual;
        if (sala && salas[sala]) {
            if (salas[sala].equipos[socket.id]) delete salas[sala].equipos[socket.id]; 
            salas[sala].jugadores--;

            if (salas[sala].enBatalla) {
                // Si ya estaban peleando, fue abandono directo. Cero tolerancia.
                console.log(`🏃‍♂️💨 [ABANDONO] Jugador huyó de la sala "${sala}". Destruyendo sala...`);
                io.to(sala).emit('rivalDesconectado');
                delete salas[sala];
                io.emit('actualizarSalas', salas);
            } else {
                // Si no estaban peleando, es el salto de página normal. Les damos 3 segundos.
                setTimeout(() => {
                    if (salas[sala]) {
                        const equiposRestantes = Object.keys(salas[sala].equipos).length;
                        if (equiposRestantes < 2 && salas[sala].jugadores < 2) {
                            io.to(sala).emit('rivalDesconectado');
                            delete salas[sala];
                            io.emit('actualizarSalas', salas);
                        }
                    }
                }, 3000);
            }
        }
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 ¡Servidor Pokémon MULTIJUGADOR activado! (Puerto ${PORT})`);
});