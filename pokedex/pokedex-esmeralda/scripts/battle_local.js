document.addEventListener('DOMContentLoaded', () => {
  const battleField = document.querySelector('.battle-field');
  const controls = document.querySelector('.battle-controls');
  const battleStatus = document.getElementById('battle-status');

  // Recuperar los equipos de la memoria
  const p1Data = JSON.parse(localStorage.getItem('localTeamP1'));
  const p2Data = JSON.parse(localStorage.getItem('localTeamP2'));

  if (!p1Data || !p2Data) {
    battleStatus.innerHTML = `Error cargando equipos. <button onclick="salirLocal()">Volver</button>`;
    return;
  }

  // Estado global de la batalla local
  window.localBattle = {
    p1: { team: p1Data.map(p => ({...p, hpMax: p.stats.hp, currentHp: p.stats.hp})), active: 0, color: '#3498db' },
    p2: { team: p2Data.map(p => ({...p, hpMax: p.stats.hp, currentHp: p.stats.hp})), active: 0, color: '#e74c3c' },
    turno: 1 // 1 o 2
  };

  battleStatus.textContent = '¡PREPÁRENSE PARA EL COMBATE!';
  
  setTimeout(() => {
    iniciarEscenarioLocal();
  }, 2000);
});

// ==========================================
// DIBUJAR LA ARENA
// ==========================================
function iniciarEscenarioLocal() {
  const p1Poke = window.localBattle.p1.team[window.localBattle.p1.active];
  const p2Poke = window.localBattle.p2.team[window.localBattle.p2.active];
  const battleField = document.querySelector('.battle-field');

  battleField.innerHTML = `
    <div class="arena-1v1" style="width: 100%; height: 100%; position: relative;">
      
      <div style="position: absolute; top: 20px; right: 80px; text-align: right;">
        <div class="hp-box" style="border: 3px solid ${window.localBattle.p2.color};">
          <div style="font-weight: bold; text-align: left; color: ${window.localBattle.p2.color};">J2 - ${p2Poke.name.toUpperCase()}</div>
          <div class="hp-bar-bg"><div id="p2-hp-fill" class="hp-bar-fill" style="width: 100%;"></div></div>
          <div id="p2-hp-text" style="font-size: 12px; font-weight: bold;">${p2Poke.currentHp} / ${p2Poke.hpMax}</div>
        </div>
        <img id="img-p2" src="${p2Poke.sprite}" style="width: 160px; transform: scaleX(-1); margin-top: -20px; transition: all 0.5s ease;">
      </div>

      <div style="position: absolute; bottom: 20px; left: 80px; text-align: left;">
        <img id="img-p1" src="${p1Poke.sprite}" style="width: 200px; margin-bottom: -30px; transition: all 0.5s ease;">
        <div class="hp-box" style="border: 3px solid ${window.localBattle.p1.color};">
          <div style="font-weight: bold; color: ${window.localBattle.p1.color};">J1 - ${p1Poke.name.toUpperCase()}</div>
          <div class="hp-bar-bg"><div id="p1-hp-fill" class="hp-bar-fill" style="width: 100%;"></div></div>
          <div id="p1-hp-text" style="text-align: right; font-size: 14px; margin-top: 5px; font-weight: bold;">
            ${p1Poke.currentHp} / ${p1Poke.hpMax}
          </div>
        </div>
      </div>

    </div>
  `;
  mostrarMenuTurno();
}

// ==========================================
// MENÚ DE TURNOS Y ATAQUES
// ==========================================
async function mostrarMenuTurno(textoPersonalizado) {
  const controls = document.querySelector('.battle-controls');
  const esTurno1 = window.localBattle.turno === 1;
  const jugadorActual = esTurno1 ? window.localBattle.p1 : window.localBattle.p2;
  const pokeActual = jugadorActual.team[jugadorActual.active];
  
  const colorBorde = jugadorActual.color;
  const nombreJugador = esTurno1 ? "JUGADOR 1" : "JUGADOR 2";
  const textoDefault = `¡Turno del ${nombreJugador}! ¿Qué hará ${pokeActual.name.toUpperCase()}?`;

  controls.innerHTML = `
    <div id="battle-dialog" style="flex: 2; background: white; border: 4px solid ${colorBorde}; border-radius: 10px; padding: 15px; margin-right: 20px; font-size: 16px; font-weight: bold; color: #333;">
      ${textoPersonalizado || textoDefault}
    </div>
    <div style="display: flex; gap: 10px; flex: 3;">
      <div id="ataques-container" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; flex: 2;">
        <div style="text-align:center; padding-top:10px;">Cargando ataques...</div>
      </div>
      <div style="display: flex; flex-direction: column; gap: 10px; flex: 1;">
        <button class="battle-btn" style="background: ${colorBorde}; color: white; height: 100%; border-radius: 10px; cursor: pointer;" onclick="abrirMenuEquipoLocal(false)">POKÉMON</button>
      </div>
    </div>
  `;

  if (!pokeActual.moves) pokeActual.moves = await obtenerMovimientosInteligentes(pokeActual.name, pokeActual.types);
  
  const container = document.getElementById('ataques-container');
  container.innerHTML = '';
  pokeActual.moves.forEach(ataque => {
    const btn = document.createElement('button');
    btn.className = `battle-btn type ${ataque.type}`; 
    btn.style.height = '100%';
    btn.style.borderRadius = '8px';
    btn.innerHTML = `${ataque.name.toUpperCase()}<br><small>Poder: ${ataque.power}</small>`;
    btn.onclick = () => procesarAtaqueLocal(ataque);
    container.appendChild(btn);
  });
}

// ==========================================
// SISTEMA DE DAÑO Y CAMBIO DE TURNO
// ==========================================
function procesarAtaqueLocal(ataque) {
  // Bloquear botones
  document.querySelectorAll('.battle-btn').forEach(b => b.disabled = true);

  const esTurno1 = window.localBattle.turno === 1;
  const atacante = esTurno1 ? window.localBattle.p1 : window.localBattle.p2;
  const defensor = esTurno1 ? window.localBattle.p2 : window.localBattle.p1;
  
  const pokeAtacante = atacante.team[atacante.active];
  const pokeDefensor = defensor.team[defensor.active];

  const dialog = document.getElementById('battle-dialog');
  dialog.textContent = `¡${pokeAtacante.name.toUpperCase()} usó ${ataque.name.toUpperCase()}!`;

  setTimeout(() => {
    if (ataque.power > 0) {
      let daño = ((ataque.power * (pokeAtacante.stats.attack / pokeDefensor.stats.defense)) / 3) + 2;
      pokeDefensor.currentHp -= Math.floor(daño < 1 ? 1 : daño);
      if (pokeDefensor.currentHp < 0) pokeDefensor.currentHp = 0;
    }

    actualizarBarrasLocal();

    if (pokeDefensor.currentHp === 0) {
      dialog.textContent = `¡${pokeDefensor.name.toUpperCase()} del ${esTurno1 ? 'JUGADOR 2' : 'JUGADOR 1'} se debilitó! 💀`;
      
      const imgTarget = document.getElementById(esTurno1 ? 'img-p2' : 'img-p1');
      if(imgTarget) {
          imgTarget.style.opacity = '0';
          imgTarget.style.transform = esTurno1 ? "scaleX(-1) translateY(30px)" : "translateY(30px)";
      }

      setTimeout(() => {
        // Verificar si el perdedor tiene más Pokémon
        const vivosDefensor = defensor.team.filter(p => p.currentHp > 0);
        if (vivosDefensor.length > 0) {
          window.localBattle.turno = esTurno1 ? 2 : 1; // Le pasamos el turno al que murió para que elija
          abrirMenuEquipoLocal(true);
        } else {
          terminarPartidaLocal(esTurno1 ? 1 : 2); // Ganó el que atacó
        }
      }, 1500);

    } else {
      // Nadie murió, cambia el turno normal
      window.localBattle.turno = esTurno1 ? 2 : 1;
      mostrarMenuTurno();
    }
  }, 1000);
}

// ==========================================
// MENÚ DE CAMBIO DE POKÉMON LOCAL
// ==========================================
window.abrirMenuEquipoLocal = function(obligatorio = false) {
  const controls = document.querySelector('.battle-controls');
  const esTurno1 = window.localBattle.turno === 1;
  const jugadorActual = esTurno1 ? window.localBattle.p1 : window.localBattle.p2;
  
  let html = `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%;">`;
  
  jugadorActual.team.forEach((poke, index) => {
    const isDead = poke.currentHp <= 0;
    const isActive = index === jugadorActual.active;
    const bg = isDead ? '#bdc3c7' : (isActive ? '#f1c40f' : jugadorActual.color);
    const disabled = (isDead || isActive) ? 'disabled' : '';

    html += `
      <button class="battle-btn" style="background: ${bg}; color: ${isDead ? '#7f8c8d' : 'white'}; font-size: 11px; padding: 5px; border-radius: 8px; cursor: ${disabled ? 'not-allowed' : 'pointer'}; border: 2px solid #333;"
              ${disabled} onclick="cambiarPokemonLocal(${index}, ${obligatorio})">
        <img src="${poke.sprite}" style="width: 40px; margin-bottom: -10px;"><br>
        <strong>${poke.name.toUpperCase()}</strong><br>
        HP: ${poke.currentHp}/${poke.hpMax}
      </button>
    `;
  });
  html += `</div>`;

  if (!obligatorio) {
    html += `<button class="battle-btn" style="background: #95a5a6; color: white; border-radius: 10px; margin-left: 10px; cursor: pointer;" onclick="mostrarMenuTurno()">CANCELAR</button>`;
  } else {
    document.getElementById('battle-dialog').textContent = `¡Elige a tu siguiente Pokémon!`;
  }
  
  controls.innerHTML = html;
}

window.cambiarPokemonLocal = function(nuevoIndex, obligatorio) {
  const esTurno1 = window.localBattle.turno === 1;
  const jugadorActual = esTurno1 ? window.localBattle.p1 : window.localBattle.p2;
  
  jugadorActual.active = nuevoIndex;
  const newPoke = jugadorActual.team[nuevoIndex];

  // Restaurar imagen a pantalla
  const imgId = esTurno1 ? 'img-p1' : 'img-p2';
  const imgTarget = document.getElementById(imgId);
  if(imgTarget) {
      imgTarget.src = newPoke.sprite;
      imgTarget.style.opacity = '1';
      imgTarget.style.transform = esTurno1 ? "translateY(0)" : "scaleX(-1) translateY(0)";
  }

  actualizarBarrasLocal();

  if (!obligatorio) {
    // Si cambiaste por gusto, pierdes el turno
    window.localBattle.turno = esTurno1 ? 2 : 1;
    mostrarMenuTurno(`¡Adelante ${newPoke.name.toUpperCase()}!`);
  } else {
    // Si entraste tras morir, ahora puedes atacar
    mostrarMenuTurno(`¡Adelante ${newPoke.name.toUpperCase()}!`);
  }
}

// ==========================================
// FUNCIONES DE APOYO
// ==========================================
function actualizarBarrasLocal() {
  const p1Poke = window.localBattle.p1.team[window.localBattle.p1.active];
  const p2Poke = window.localBattle.p2.team[window.localBattle.p2.active];

  // Jugador 1
  const p1Percent = (p1Poke.currentHp / p1Poke.hpMax) * 100;
  const p1Fill = document.getElementById('p1-hp-fill');
  if(p1Fill) { p1Fill.style.width = `${p1Percent}%`; p1Fill.style.background = getHpColor(p1Percent); }
  const p1Text = document.getElementById('p1-hp-text');
  if(p1Text) { p1Text.textContent = `${p1Poke.currentHp} / ${p1Poke.hpMax}`; }
  document.querySelector('.hp-box:last-child > div:first-child').textContent = `J1 - ${p1Poke.name.toUpperCase()}`;

  // Jugador 2
  const p2Percent = (p2Poke.currentHp / p2Poke.hpMax) * 100;
  const p2Fill = document.getElementById('p2-hp-fill');
  if(p2Fill) { p2Fill.style.width = `${p2Percent}%`; p2Fill.style.background = getHpColor(p2Percent); }
  const p2Text = document.getElementById('p2-hp-text');
  if(p2Text) { p2Text.textContent = `${p2Poke.currentHp} / ${p2Poke.hpMax}`; }
  document.querySelector('.hp-box:first-child > div:first-child').textContent = `J2 - ${p2Poke.name.toUpperCase()}`;
}

function getHpColor(percent) {
  if (percent <= 20) return '#e74c3c';
  if (percent <= 50) return '#f1c40f';
  return '#2ecc71';
}

function terminarPartidaLocal(jugadorGanador) {
  const battleField = document.querySelector('.battle-field');
  const color = jugadorGanador === 1 ? window.localBattle.p1.color : window.localBattle.p2.color;
  
  battleField.innerHTML = `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: white; text-align: center; width: 100%;">
      <h1 style="font-size: 38px; color: ${color}; text-shadow: 2px 2px 0 #000;">¡EL JUGADOR ${jugadorGanador} ES EL GANADOR! 🏆</h1>
      <button onclick="salirLocal()" style="margin-top:20px; padding: 15px 30px; font-size: 16px; font-weight: bold; background: ${color}; border: none; border-radius: 10px; cursor: pointer; color: white; box-shadow: 0 4px 6px rgba(0,0,0,0.3); z-index: 9999;">
        VOLVER A LA POKÉDEX
      </button>
    </div>
  `;
  document.querySelector('.battle-controls').innerHTML = '';
}

window.salirLocal = function() {
  localStorage.removeItem('localTeamP1');
  localStorage.removeItem('localTeamP2');
  localStorage.removeItem('gameMode');
  window.location.href = 'index.html';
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