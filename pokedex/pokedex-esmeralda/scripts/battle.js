const socket = io();
let miTurnoMultijugador = false; 

document.addEventListener('DOMContentLoaded', () => {
  const playerTeamContainer = document.getElementById('player-team');
  const noTeamMessage = document.getElementById('no-team-message');
  const battleStatus = document.getElementById('battle-status');
  const goBackBtn = document.getElementById('go-back-btn');
  const backBtn = document.getElementById('back-btn');
  const fightBtn = document.getElementById('fight-btn');

  window.battleState = {
    playerTeam: [],
    cpuTeam: [], 
    playerActiveIndex: 0, 
    cpuActiveIndex: 0
  };

  const savedTeam = localStorage.getItem('hoennTeam');
  const isConfirmed = localStorage.getItem('hoennTeamConfirmed') === 'true';
  const gameMode = localStorage.getItem('gameMode'); 
  const roomName = localStorage.getItem('multiplayerRoom');
  
  if (!savedTeam || !isConfirmed) {
    noTeamMessage.classList.remove('hidden');
    battleStatus.textContent = 'Esperando equipo...';
    return;
  }
  
  try {
    const teamData = JSON.parse(savedTeam);
    playerTeamContainer.innerHTML = ''; 
    const validTeam = teamData.filter(pokemon => pokemon !== null);
    
    window.battleState.playerTeam = validTeam.map(p => ({
      ...p,
      currentHp: p.stats.hp 
    }));
    
    validTeam.forEach((pokemon, index) => {
      const pokemonElement = document.createElement('div');
      pokemonElement.className = 'battle-pokemon';
      const tiposHTML = pokemon.types.map(type => `<span class="type ${type}">${type.toUpperCase()}</span>`).join('');
      
      pokemonElement.innerHTML = `
        <div class="pokemon-number">${index + 1}</div>
        <img src="${pokemon.sprite}" alt="${pokemon.name}">
        <div class="pokemon-info">
          <div class="pokemon-name">${pokemon.name.toUpperCase()}</div>
          <div class="pokemon-types">${tiposHTML}</div>
          <div class="pokemon-stats">
            <div class="stat-row"><span class="stat-label">HP:</span> <strong class="stat-value">${pokemon.stats.hp}</strong></div>
            <div class="stat-row"><span class="stat-label">ATQ:</span> <strong class="stat-value">${pokemon.stats.attack}</strong></div>
            <div class="stat-row"><span class="stat-label">DEF:</span> <strong class="stat-value">${pokemon.stats.defense}</strong></div>
          </div>
        </div>
      `;
      playerTeamContainer.appendChild(pokemonElement);
    });

    // ==========================================
    // INICIO MULTIJUGADOR
    // ==========================================
    if (gameMode === 'multi') {
      battleStatus.textContent = 'Sincronizando equipos con el servidor...';
      fightBtn.style.display = 'none'; 
      backBtn.style.display = 'none';

      socket.emit('estoyListo', { sala: roomName, equipo: window.battleState.playerTeam });

      socket.on('arrancarBatalla', (data) => {
          const { equipoRival, miTurno } = data;
          miTurnoMultijugador = miTurno; 
          
          battleStatus.textContent = miTurno ? '¡Empiezas tú! ¡Prepárate!' : '¡El rival empieza! ¡Prepárate!';
          window.battleState.cpuTeam = equipoRival.map(p => ({ ...p, hpMax: p.stats.hp, currentHp: p.stats.hp }));

          setTimeout(() => { iniciarCombate1v1(); }, 2500);
      });

      // ✨ NUEVO: Pantalla gráfica de abandono
      socket.on('rivalDesconectado', () => {
          const battleField = document.querySelector('.battle-field');
          const comandoSalida = "localStorage.removeItem('multiplayerRoom'); localStorage.removeItem('gameMode'); window.location.href='index.html';";
          
          battleField.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: white; text-align: center; width: 100%;">
              <h1 style="font-size: 32px; color: #f1c40f; text-shadow: 2px 2px 0 #000;">¡EL RIVAL HUYÓ! 🏃‍♂️💨</h1>
              <p style="font-size: 18px; font-weight: bold; margin-top: 10px; text-shadow: 1px 1px 0 #000;">La conexión de tu oponente se perdió y la sala ha sido cerrada.</p>
              <button onclick="${comandoSalida}" style="margin-top:20px; padding: 15px 30px; font-size: 16px; font-weight: bold; background: #e74c3c; border: none; border-radius: 10px; cursor: pointer; color: white; box-shadow: 0 4px 6px rgba(0,0,0,0.3); z-index: 9999; position: relative;">
                VOLVER A LA POKÉDEX
              </button>
            </div>
          `;
          document.querySelector('.battle-controls').innerHTML = '';
      });

      socket.on('recibirAtaque', (data) => {
          const { idAtacante, ataque } = data;
          if (idAtacante === socket.id) {
              procesarDañoVisual(ataque, window.battleState.playerTeam[window.battleState.playerActiveIndex], window.battleState.cpuTeam[window.battleState.cpuActiveIndex], true);
          } else {
              procesarDañoVisual(ataque, window.battleState.cpuTeam[window.battleState.cpuActiveIndex], window.battleState.playerTeam[window.battleState.playerActiveIndex], false);
          }
      });

      // ¡NUEVO! ESCUCHANDO SI EL RIVAL CAMBIA DE POKÉMON
      socket.on('rivalCambioPokemon', (nuevoIndex) => {
          window.battleState.cpuActiveIndex = nuevoIndex;
          const nuevoRival = window.battleState.cpuTeam[nuevoIndex];
          
          const dialog = document.getElementById('battle-dialog');
          if(dialog) dialog.textContent = `¡El rival envía a ${nuevoRival.name.toUpperCase()}!`;
          actualizarEscenario();
      });

    } else {
      // INICIO CPU NORMAL
      battleStatus.textContent = `Equipo de ${validTeam.length} Pokémon listo`;
      
      fightBtn.addEventListener('click', async () => {
        battleStatus.textContent = 'Generando equipo rival...';
        fightBtn.disabled = true;
        
        try {
          const cpuIds = [];
          for(let i = 0; i < 6; i++) { cpuIds.push(Math.floor(Math.random() * (386 - 252 + 1)) + 252); }
          const cpuTeamPromises = cpuIds.map(id => fetch(`https://pokeapi.co/api/v2/pokemon/${id}`).then(res => res.json()));
          const cpuTeamData = await Promise.all(cpuTeamPromises);

          window.battleState.cpuTeam = cpuTeamData.map(p => ({
            name: p.name,
            sprite: p.sprites.front_default,
            hpMax: p.stats[0].base_stat,
            currentHp: p.stats[0].base_stat,
            types: p.types.map(t => t.type.name),
            stats: { hp: p.stats[0].base_stat, attack: p.stats[1].base_stat, defense: p.stats[2].base_stat, speed: p.stats[5].base_stat }
          }));

          battleStatus.textContent = '¡Empieza la batalla!';
          fightBtn.style.display = 'none';
          backBtn.style.display = 'none';
          setTimeout(() => { iniciarCombate1v1(); }, 2500);

        } catch (error) {
          battleStatus.textContent = 'Error. Intenta de nuevo.';
          fightBtn.disabled = false;
        }
      });
    }

  } catch (error) {
    noTeamMessage.classList.remove('hidden');
  }
  
  goBackBtn.addEventListener('click', () => window.volverAPokedex());
  if (backBtn) backBtn.addEventListener('click', () => window.volverAPokedex());
});

// ==========================================
// ARENA Y CONTROLES
// ==========================================
function iniciarCombate1v1() {
  const battleField = document.querySelector('.battle-field');
  const cpuPoke = window.battleState.cpuTeam[window.battleState.cpuActiveIndex];
  const playerPoke = window.battleState.playerTeam[window.battleState.playerActiveIndex];

  document.querySelector('.player-trainer').style.display = 'none';
  document.getElementById('player-team').style.display = 'none';
  if(document.querySelector('.opponent-area')) document.querySelector('.opponent-area').style.display = 'none';

  const arenaHTML = `
    <div class="arena-1v1" style="width: 100%; height: 100%; position: relative;">
      <div style="position: absolute; top: 20px; right: 80px; text-align: right;">
        <div class="hp-box">
          <div style="font-weight: bold; text-align: left;">${cpuPoke.name.toUpperCase()}</div>
          <div class="hp-bar-bg"><div id="cpu-hp-fill" class="hp-bar-fill" style="width: 100%;"></div></div>
        </div>
        <img src="${cpuPoke.sprite}" style="width: 160px; transform: scaleX(-1); margin-top: -20px;">
      </div>
      <div style="position: absolute; bottom: 20px; left: 80px; text-align: left;">
        <img src="${playerPoke.sprite}" style="width: 200px; margin-bottom: -30px;">
        <div class="hp-box">
          <div style="font-weight: bold;">${playerPoke.name.toUpperCase()}</div>
          <div class="hp-bar-bg"><div id="player-hp-fill" class="hp-bar-fill" style="width: 100%;"></div></div>
          <div id="player-hp-text" style="text-align: right; font-size: 14px; margin-top: 5px; font-weight: bold;">
            ${playerPoke.currentHp} / ${playerPoke.stats.hp}
          </div>
        </div>
      </div>
    </div>
  `;
  battleField.insertAdjacentHTML('beforeend', arenaHTML);
  
  const gameMode = localStorage.getItem('gameMode'); 
  if (gameMode === 'multi') {
      restaurarMenuAtaques(miTurnoMultijugador ? `¡Un ${cpuPoke.name.toUpperCase()} enemigo apareció! ¡Es tu turno!` : `Esperando el ataque del rival...`);
  } else {
      restaurarMenuAtaques(`¡Un ${cpuPoke.name.toUpperCase()} salvaje apareció!`);
  }
}

window.restaurarMenuAtaques = function(texto) {
  const controls = document.querySelector('.battle-controls');
  const playerPoke = window.battleState.playerTeam[window.battleState.playerActiveIndex];
  
  controls.innerHTML = `
    <div id="battle-dialog" style="flex: 2; background: white; border: 3px solid #6b8e23; border-radius: 10px; padding: 15px; margin-right: 20px; font-size: 16px; font-weight: bold;">
      ${texto || `¿Qué debería hacer ${playerPoke.name.toUpperCase()}?`}
    </div>
    <div style="display: flex; gap: 10px; flex: 3;">
      <div id="ataques-container" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; flex: 2;"></div>
      <div style="display: flex; flex-direction: column; gap: 10px; flex: 1;">
        <button class="battle-btn btn-pokemon" style="background: #2ecc71; color: white; height: 100%; border-radius: 10px; cursor: pointer;" onclick="abrirMenuEquipo(false)">POKÉMON</button>
      </div>
    </div>
  `;
  cargarAtaquesReales(playerPoke);
}

window.abrirMenuEquipo = function(obligatorio = false) {
  const controls = document.querySelector('.battle-controls');
  const team = window.battleState.playerTeam;
  const activeIdx = window.battleState.playerActiveIndex;
  const gameMode = localStorage.getItem('gameMode');

  if (gameMode === 'multi' && !miTurnoMultijugador && !obligatorio) {
      alert("¡No es tu turno! No puedes cambiar de Pokémon ahora.");
      return;
  }

  let html = `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%;">`;
  team.forEach((poke, index) => {
    const isDead = poke.currentHp <= 0;
    const isActive = index === activeIdx;
    const bg = isDead ? '#e74c3c' : (isActive ? '#f1c40f' : '#2ecc71');
    const disabled = (isDead || isActive) ? 'disabled' : '';

    html += `
      <button class="battle-btn" style="background: ${bg}; color: ${isDead ? 'white' : 'black'}; font-size: 11px; padding: 5px; border-radius: 8px; cursor: ${disabled ? 'not-allowed' : 'pointer'}; border: 2px solid #333;"
              ${disabled} onclick="cambiarPokemonJugador(${index}, ${obligatorio})">
        <img src="${poke.sprite}" style="width: 40px; margin-bottom: -10px;"><br>
        <strong>${poke.name.toUpperCase()}</strong><br>
        HP: ${poke.currentHp}/${poke.stats.hp}
      </button>
    `;
  });
  html += `</div>`;

  if (!obligatorio) {
    html += `<button class="battle-btn" style="background: #95a5a6; color: white; border-radius: 10px; margin-left: 10px; cursor: pointer;" onclick="restaurarMenuAtaques()">CANCELAR</button>`;
  }
  controls.innerHTML = html;
}

window.cambiarPokemonJugador = function(nuevoIndex, obligatorio) {
  window.battleState.playerActiveIndex = nuevoIndex;
  const newPoke = window.battleState.playerTeam[nuevoIndex];

  actualizarEscenario();
  const gameMode = localStorage.getItem('gameMode');

  if (gameMode === 'multi') {
      const roomName = localStorage.getItem('multiplayerRoom');
      
      // ¡NUEVO! Le avisamos al servidor qué índice de Pokémon elegimos
      socket.emit('cambiarPokemon', { sala: roomName, index: nuevoIndex });

      if (!obligatorio) {
          socket.emit('enviarAtaque', { sala: roomName, ataque: { name: "CAMBIO DE POKÉMON", power: 0 } });
          restaurarMenuAtaques(`¡Adelante ${newPoke.name.toUpperCase()}! Esperando al rival...`);
          bloquearBotones(true);
      } else {
          restaurarMenuAtaques(`¡Adelante ${newPoke.name.toUpperCase()}!`);
          bloquearBotones(false);
      }
  } else {
      restaurarMenuAtaques(obligatorio ? `¡Adelante ${newPoke.name.toUpperCase()}!` : `¡Adelante ${newPoke.name.toUpperCase()}!`);
      if (!obligatorio) setTimeout(turnoCPU, 1500);
  }
}

// ==========================================
// LÓGICA DE GOLPES (CPU Y MULTI)
// ==========================================
window.ejecutarAtaqueReal = function(ataque, botonPresionado) {
  const gameMode = localStorage.getItem('gameMode');
  bloquearBotones(true);

  if (gameMode === 'multi') {
      if (!miTurnoMultijugador) {
          alert("¡Espera el ataque de tu rival!");
          return;
      }
      const roomName = localStorage.getItem('multiplayerRoom');
      socket.emit('enviarAtaque', { sala: roomName, ataque: ataque });
  } else {
      const cpuPoke = window.battleState.cpuTeam[window.battleState.cpuActiveIndex];
      const playerPoke = window.battleState.playerTeam[window.battleState.playerActiveIndex];
      procesarDañoVisual(ataque, playerPoke, cpuPoke, true);
  }
};
function procesarDañoVisual(ataque, pokeAtacante, pokeReceptor, lePegoAlEnemigo) {
  const dialog = document.getElementById('battle-dialog');
  dialog.textContent = `¡${pokeAtacante.name.toUpperCase()} usó ${ataque.name.toUpperCase()}!`;

  setTimeout(() => {
    if (ataque.power > 0) {
        let daño = ((ataque.power * (pokeAtacante.stats.attack / pokeReceptor.stats.defense)) / 3) + 2;
        daño = Math.floor(daño);
        if (daño < 1) daño = 1; 
        pokeReceptor.currentHp -= daño;
        if (pokeReceptor.currentHp < 0) pokeReceptor.currentHp = 0;
    }

    actualizarEscenario();
    const gameMode = localStorage.getItem('gameMode');

    if (pokeReceptor.currentHp === 0) {
      dialog.textContent = `¡${pokeReceptor.name.toUpperCase()} se debilitó! 💀`;
      
      const imgTarget = lePegoAlEnemigo
          ? document.querySelector('.arena-1v1 > div:first-child img')
          : document.querySelector('.arena-1v1 > div:last-child img');
      if(imgTarget) {
          imgTarget.style.transition = "all 0.5s ease";
          imgTarget.style.opacity = '0';
          imgTarget.style.transform = lePegoAlEnemigo ? "scaleX(-1) translateY(30px)" : "translateY(30px)";
      }

      setTimeout(() => {
        if (lePegoAlEnemigo) {
            // ¡EL RIVAL MURIÓ! Vamos a contar cuántos le quedan vivos
            const vivosRival = window.battleState.cpuTeam.map((p, i) => ({...p, index: i})).filter(p => p.currentHp > 0);
            
            if (vivosRival.length > 0) {
                // AÚN LE QUEDAN POKÉMON
                if (gameMode === 'multi') {
                    dialog.textContent = `Esperando a que el rival envíe otro Pokémon...`;
                    miTurnoMultijugador = false; 
                    bloquearBotones(true);
                } else {
                    const nuevoRival = vivosRival[Math.floor(Math.random() * vivosRival.length)];
                    window.battleState.cpuActiveIndex = nuevoRival.index;
                    dialog.textContent = `¡El rival envía a ${nuevoRival.name.toUpperCase()}!`;
                    actualizarEscenario();
                    setTimeout(() => restaurarMenuAtaques(), 2000);
                }
            } else {
                // 🏆 ¡GANASTE! YA NO LE QUEDAN POKÉMON
                terminarBatalla(true);
            }
        } else {
            // MORISTE TÚ
            const vivosPlayer = window.battleState.playerTeam.filter(p => p.currentHp > 0);
            if (vivosPlayer.length > 0) {
                abrirMenuEquipo(true); 
                if (gameMode === 'multi') miTurnoMultijugador = true; 
            } else {
                // 💀 ¡PERDISTE! YA NO TE QUEDAN POKÉMON
                terminarBatalla(false);
            }
        }
      }, 1500);

    } else {
        // NADIE MURIÓ -> CAMBIO DE TURNO
        if (gameMode === 'multi') {
            miTurnoMultijugador = !lePegoAlEnemigo; 
            setTimeout(() => {
                restaurarMenuAtaques(miTurnoMultijugador ? `¡Es tu turno! ¿Qué hará ${window.battleState.playerTeam[window.battleState.playerActiveIndex].name.toUpperCase()}?` : `Esperando ataque rival...`);
                bloquearBotones(!miTurnoMultijugador);
            }, 1500);
        } else {
            if (lePegoAlEnemigo) setTimeout(turnoCPU, 1500); 
            else setTimeout(() => restaurarMenuAtaques(), 1500); 
        }
    }
  }, 1000);
}

// ==========================================
// TURNO CPU (SOLO PARA MODO 1 JUGADOR)
// ==========================================
window.turnoCPU = async function() {
  const dialog = document.getElementById('battle-dialog');
  const cpuPoke = window.battleState.cpuTeam[window.battleState.cpuActiveIndex];
  const playerPoke = window.battleState.playerTeam[window.battleState.playerActiveIndex];

  const vivosCPU = window.battleState.cpuTeam.map((p, i) => ({...p, index: i})).filter(p => p.currentHp > 0 && p.index !== window.battleState.cpuActiveIndex);
  const hpPorcentaje = cpuPoke.currentHp / cpuPoke.hpMax;

  if (vivosCPU.length > 0 && hpPorcentaje <= 0.3 && Math.random() < 0.4) {
    const nuevoRival = vivosCPU[Math.floor(Math.random() * vivosCPU.length)];
    window.battleState.cpuActiveIndex = nuevoRival.index;
    dialog.textContent = `¡El rival retira a ${cpuPoke.name.toUpperCase()} y envía a ${nuevoRival.name.toUpperCase()}!`;
    actualizarEscenario();
    setTimeout(() => restaurarMenuAtaques(), 2000);
    return; 
  }

  dialog.textContent = `¡El ${cpuPoke.name.toUpperCase()} rival se prepara para atacar!`;
  if (!cpuPoke.moves) cpuPoke.moves = await obtenerMovimientosInteligentes(cpuPoke.name, cpuPoke.types);

  setTimeout(() => {
    const ataqueElegido = cpuPoke.moves[Math.floor(Math.random() * cpuPoke.moves.length)];
    procesarDañoVisual(ataqueElegido, cpuPoke, playerPoke, false); 
  }, 1500); 
};

// ==========================================
// FUNCIONES AUXILIARES Y BOTÓN DE SALIDA
// ==========================================
function actualizarEscenario() {
  const cpuPoke = window.battleState.cpuTeam[window.battleState.cpuActiveIndex];
  const playerPoke = window.battleState.playerTeam[window.battleState.playerActiveIndex];

  const cpuDiv = document.querySelector('.arena-1v1 > div:first-child'); 
  if(cpuDiv) {
    cpuDiv.querySelector('.hp-box > div:first-child').textContent = cpuPoke.name.toUpperCase();
    const img = cpuDiv.querySelector('img');
    img.src = cpuPoke.sprite;
    
    // ✨ NUEVO: Asegurarnos de que el nuevo Pokémon sea visible
    img.style.transition = "none";
    img.style.opacity = '1';
    img.style.transform = "scaleX(-1) translateY(0)"; 

    const cpuPercent = (cpuPoke.currentHp / cpuPoke.hpMax) * 100;
    const cpuHpFill = document.getElementById('cpu-hp-fill');
    cpuHpFill.style.width = `${cpuPercent}%`;
    cpuHpFill.style.background = getHpColor(cpuPercent);
  }

  const playerDiv = document.querySelector('.arena-1v1 > div:last-child'); 
  if(playerDiv) {
    playerDiv.querySelector('.hp-box > div:first-child').textContent = playerPoke.name.toUpperCase();
    const img = playerDiv.querySelector('img');
    img.src = playerPoke.sprite;
    
    // ✨ NUEVO: Asegurarnos de que tu nuevo Pokémon sea visible
    img.style.transition = "none";
    img.style.opacity = '1';
    img.style.transform = "translateY(0)";

    const playerPercent = (playerPoke.currentHp / playerPoke.stats.hp) * 100;
    const playerHpFill = document.getElementById('player-hp-fill');
    playerHpFill.style.width = `${playerPercent}%`;
    playerHpFill.style.background = getHpColor(playerPercent);
    document.getElementById('player-hp-text').textContent = `${playerPoke.currentHp} / ${playerPoke.stats.hp}`;
  }
}

function getHpColor(percent) {
  if (percent <= 20) return '#e74c3c';
  if (percent <= 50) return '#f1c40f';
  return '#2ecc71';
}

window.volverAPokedex = function() {
    localStorage.removeItem('multiplayerRoom');
    localStorage.removeItem('gameMode');
    window.location.href = 'index.html';
}

function terminarBatalla(victoria) {
  const battleField = document.querySelector('.battle-field');
  const color = victoria ? '#2ecc71' : '#e74c3c';
  const mensaje = victoria ? '¡HAS GANADO LA BATALLA! 🏆' : '¡HAS SIDO DERROTADO! 💀';

  battleField.innerHTML = `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: white; text-align: center; width: 100%;">
      <h1 style="font-size: 32px; color: ${color}; text-shadow: 2px 2px 0 #000;">${mensaje}</h1>
      <button id="btn-final-salir" style="margin-top:20px; padding: 15px 30px; font-size: 16px; font-weight: bold; background: ${color}; border: none; border-radius: 10px; cursor: pointer; color: white; box-shadow: 0 4px 6px rgba(0,0,0,0.3); z-index: 9999; position: relative;">
        VOLVER A LA POKÉDEX
      </button>
    </div>
  `;
  
  // Limpiamos los controles de abajo
  document.querySelector('.battle-controls').innerHTML = '';

  // Asignamos el evento de clic directamente desde JavaScript (100% a prueba de fallos)
  document.getElementById('btn-final-salir').addEventListener('click', () => {
      localStorage.removeItem('multiplayerRoom');
      localStorage.removeItem('gameMode');
      window.location.href = 'index.html';
  });
}

function bloquearBotones(bloquear) {
    const botones = document.querySelectorAll('#ataques-container button, .btn-pokemon');
    botones.forEach(b => b.disabled = bloquear);
}

async function cargarAtaquesReales(playerPoke) {
  const container = document.getElementById('ataques-container');
  const dialog = document.getElementById('battle-dialog');
  try {
    if (!playerPoke.moves) playerPoke.moves = await obtenerMovimientosInteligentes(playerPoke.name, playerPoke.types);
    container.innerHTML = '';
    playerPoke.moves.forEach(ataque => {
      const btn = document.createElement('button');
      btn.className = `battle-btn type ${ataque.type}`; 
      btn.style.height = '100%';
      btn.style.cursor = 'pointer';
      btn.style.borderRadius = '8px';
      btn.innerHTML = `${ataque.name.toUpperCase()}<br><small style="font-weight: normal;">Poder: ${ataque.power}</small>`;
      
      btn.onclick = () => ejecutarAtaqueReal(ataque, btn);
      container.appendChild(btn);
    });
    const gameMode = localStorage.getItem('gameMode');
    if (gameMode === 'multi' && !miTurnoMultijugador) bloquearBotones(true);

  } catch (error) {
    dialog.textContent = "Error al cargar los ataques.";
  }
}

function pickRandom(arr, n) { return [...arr].sort(() => 0.5 - Math.random()).slice(0, n); }

async function obtenerMovimientosInteligentes(pokemonName, tiposPokemon) {
  const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonName.toLowerCase()}`);
  const data = await res.json();
  const movesBase = data.moves.map(m => m.move.url);
  const allMovesData = await Promise.all(movesBase.map(url => fetch(url).then(r => r.json())));
  
  const withDamage = allMovesData.filter(m => m.power);
  const stab = withDamage.filter(m => tiposPokemon.includes(m.type.name));
  const normal = withDamage.filter(m => m.type.name === "normal");
  const other = withDamage.filter(m => !tiposPokemon.includes(m.type.name) && m.type.name !== "normal");

  let seleccion = [...pickRandom(stab, 2), ...pickRandom(normal, 1), ...pickRandom(other, 1)];
  const poolExtra = [...stab, ...normal, ...other].filter(m => !seleccion.includes(m));
  while (seleccion.length < 4 && poolExtra.length > 0) seleccion.push(poolExtra.shift());
  
  return seleccion.map(m => ({ name: m.name, power: m.power, type: m.type.name }));
}