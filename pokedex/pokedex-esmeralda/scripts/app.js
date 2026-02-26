// Conectar este cliente al servidor de batallas
const socket = io();
const pokemonList = document.getElementById("pokemon-list");
const details = document.getElementById("pokemon-details");
const teamCounter = document.getElementById("team-counter");
const teamSlots = document.querySelectorAll(".team-slot");
const confirmBtn = document.getElementById("confirm-team-btn");
const teamMessage = document.getElementById("team-message");

let hoennPokemon = [];
let team = new Array(6).fill(null);
let teamConfirmed = false;
const MAX_TEAM = 6;

/* =======================
   Cargar Pokémon Hoenn
======================= */
for (let id = 252; id <= 386; id++) {
  fetch(`https://pokeapi.co/api/v2/pokemon/${id}`)
    .then(res => res.json())
    .then(data => {
      hoennPokemon.push(data);
      if (hoennPokemon.length === 135) {
        mostrarPokemonOrdenados();
      }
    });
}

/* =======================
   Mostrar lista ordenada
======================= */
function mostrarPokemonOrdenados() {
  hoennPokemon
    .sort((a, b) => a.id - b.id)
    .forEach(pokemon => {
      const card = document.createElement("div");
      card.className = "pokemon-card";
      card.dataset.id = pokemon.id;

      card.innerHTML = `
        <img src="${pokemon.sprites.front_default}">
        <p>${pokemon.id} - ${pokemon.name.toUpperCase()}</p>
      `;

      card.addEventListener("click", () => {
        toggleTeam(pokemon, card);
        mostrarDetalles(pokemon);
      });

      pokemonList.appendChild(card);
    });
}

/* =======================
   Equipo (slots fijos)
======================= */
function toggleTeam(pokemon, card) {
  if (teamConfirmed) return;

  const currentIndex = team.findIndex(p => p?.id === pokemon.id);

  // Quitar
  if (currentIndex !== -1) {
    team[currentIndex] = null;
    card.classList.remove("selected");
    actualizarSlots();
    return;
  }

  // Agregar
  const freeIndex = team.findIndex(p => p === null);
  if (freeIndex === -1) {
    teamMessage.textContent = "¡Equipo completo!";
    teamMessage.classList.remove("hidden");
    setTimeout(() => {
      teamMessage.classList.add("hidden");
    }, 1500);
    return;
  }

  team[freeIndex] = pokemon;
  card.classList.add("selected");
  actualizarSlots();
}

function actualizarSlots() {
  let count = 0;

  teamSlots.forEach((slot, index) => {
    slot.innerHTML = "";

    const p = team[index];
    if (p) {
      count++;
      const number = document.createElement("div");
      number.textContent = index + 1;
      number.style.fontWeight = "bold";
      number.style.fontSize = "14px";
      number.style.marginBottom = "4px";
      slot.appendChild(number);
      
      const img = document.createElement("img");
      img.src = p.sprites.front_default;

      const name = document.createElement("div");
      name.className = "pokemon-name";
      name.textContent = p.name.toUpperCase();

      const btn = document.createElement("button");
      btn.className = "remove-btn";
      btn.textContent = "Quitar";
      btn.disabled = teamConfirmed;
      btn.onclick = () => {
        if (teamConfirmed) return;
        team[index] = null;
        document
          .querySelector(`.pokemon-card[data-id="${p.id}"]`)
          ?.classList.remove("selected");
        actualizarSlots();
      };

      slot.appendChild(img);
      slot.appendChild(name);
      slot.appendChild(btn);
    }
  });

  teamCounter.textContent = `Equipo: ${count} / ${MAX_TEAM}`;
  
  if (count === 6) {
    confirmBtn.disabled = false;
  } else {
    confirmBtn.disabled = false; 
  }
}

/* =======================
   Detalles Pokémon
======================= */
function mostrarDetalles(pokemon) {
  const tiposPokemon = pokemon.types.map(t => t.type.name);

  const tiposHTML = tiposPokemon
    .map(t => `<span class="type ${t}">${t.toUpperCase()}</span>`)
    .join("");

  details.innerHTML = `
    <div class="pokemon-header">
      <div>
        <h3>${pokemon.name.toUpperCase()}</h3>
        <div>${tiposHTML}</div>
      </div>
      <img class="pokemon-image-large"
           src="${pokemon.sprites.front_default}">
    </div>

    <p><strong>Stats:</strong></p>
    <ul class="stats-list">
      <li>HP: ${pokemon.stats[0].base_stat}</li>
      <li>Ataque: ${pokemon.stats[1].base_stat}</li>
      <li>Defensa: ${pokemon.stats[2].base_stat}</li>
      <li>Ataque Especial: ${pokemon.stats[3].base_stat}</li>
      <li>Defensa Especial: ${pokemon.stats[4].base_stat}</li>
      <li>Velocidad: ${pokemon.stats[5].base_stat}</li>
    </ul>

    <p><strong>Movimientos:</strong></p>
    <p>Cargando...</p>
  `;

  cargarMovimientos(pokemon, tiposPokemon);
}

/* =======================
   Movimientos inteligentes
======================= */
function pickRandom(arr, n) {
  return [...arr].sort(() => 0.5 - Math.random()).slice(0, n);
}

function cargarMovimientos(pokemon, tiposPokemon) {
  const movesBase = pokemon.moves.map(m => m.move.url);

  Promise.all(movesBase.map(url => fetch(url).then(res => res.json())))
    .then(allMovesData => {
      const withDamage = allMovesData.filter(m => m.power);
      const stab = withDamage.filter(m => tiposPokemon.includes(m.type.name));
      const normal = withDamage.filter(m => m.type.name === "normal");
      const other = withDamage.filter(
        m => !tiposPokemon.includes(m.type.name) && m.type.name !== "normal"
      );

      let seleccion = [
        ...pickRandom(stab, 2),
        ...pickRandom(normal, 1),
        ...pickRandom(other, 1)
      ];

      const poolExtra = [...stab, ...normal, ...other]
        .filter(m => !seleccion.includes(m));

      while (seleccion.length < 4 && poolExtra.length > 0) {
        seleccion.push(poolExtra.shift());
      }

      const movesHTML = seleccion.map(move => `
        <li class="move-item">
          <div class="move-name">
            ${move.name.toUpperCase()}
            <span class="type ${move.type.name}">
              ${move.type.name}
            </span>
          </div>
          <div class="move-stats">
            Power: ${move.power ?? "--"} | Acc: ${move.accuracy ?? "--"} | PP: ${move.pp ?? "--"}
          </div>
        </li>
      `).join("");

      details.innerHTML += `<ul class="moves-list">${movesHTML}</ul>`;
    })
    .catch(error => {
      console.error("Error cargando movimientos:", error);
      details.innerHTML += `<p class="error">Error cargando movimientos</p>`;
    });
}

/* =======================
   Confirmar/Desconfirmar equipo
======================= */
confirmBtn.addEventListener("click", () => {
  const filled = team.filter(p => p !== null).length;

  // 🔁 DESCONFIRMAR
  if (teamConfirmed) {
    teamConfirmed = false;
    document.body.classList.remove("team-confirmed");
    
    confirmBtn.textContent = "Confirmar equipo";
    confirmBtn.classList.remove("desconfirmar");
    
    // Ocultar botones de modos de juego al desconfirmar
    document.getElementById('mode-controls').style.display = 'none';
    teamMessage.classList.add("hidden");
    
    // Rehabilitar interacciones
    document.querySelectorAll(".pokemon-card").forEach(card => {
      card.style.opacity = "1";
      card.style.pointerEvents = "auto";
    });
    
    console.log("Equipo desconfirmado");
    return;
  }

  // 🚫 NO COMPLETO
  if (filled < 6) {
    teamMessage.textContent = "Debes tener 6 Pokémon";
    teamMessage.classList.remove("hidden");
    setTimeout(() => {
      teamMessage.classList.add("hidden");
    }, 2000);
    return;
  }

  // ✅ CONFIRMAR
  teamConfirmed = true;
  document.body.classList.add("team-confirmed");
  
  confirmBtn.textContent = "Desconfirmar equipo";
  confirmBtn.classList.add("desconfirmar");
  
  // ✨ MAGIA PARA EL JUGADOR 2
  const p1Team = localStorage.getItem('localTeamP1');
  
  if (p1Team) {
    // Si ya existe el equipo 1, significa que somos el JUGADOR 2
    teamMessage.textContent = "¡Equipo del Jugador 2 listo!";
    document.getElementById('btn-vs-cpu').style.display = 'none'; // Ocultamos CPU
    document.getElementById('btn-vs-player').style.display = 'none'; // Ocultamos Multi
    
    // Transformamos el botón local en el de Inicio
    const btnLocal = document.getElementById('btn-vs-local');
    btnLocal.textContent = "⚔️ ¡INICIAR COMBATE!";
    btnLocal.style.flex = "100%"; // Que ocupe todo el ancho él solito
  } else {
    // Si no existe, somos el JUGADOR 1 normal
    teamMessage.textContent = "Elige un modo de juego:";
    document.getElementById('btn-vs-cpu').style.display = '';
    document.getElementById('btn-vs-player').style.display = '';
    
    const btnLocal = document.getElementById('btn-vs-local');
    btnLocal.textContent = "VS LOCAL";
    btnLocal.style.flex = "1";
  }
  
  teamMessage.classList.remove("hidden");
  
  // MOSTRAR LOS BOTONES DE MODO DE JUEGO
  document.getElementById('initial-controls').appendChild(confirmBtn); 
  document.getElementById('mode-controls').style.display = 'flex';
  document.getElementById('mode-controls').classList.remove('hidden');

  // Guardar equipo completo en localStorage
  const teamData = team.map(p => ({
    id: p.id,
    name: p.name,
    sprite: p.sprites.front_default,
    types: p.types.map(t => t.type.name),
    stats: {
      hp: p.stats[0].base_stat,
      attack: p.stats[1].base_stat,
      defense: p.stats[2].base_stat,
      spAttack: p.stats[3].base_stat,
      spDefense: p.stats[4].base_stat,
      speed: p.stats[5].base_stat
    }
  }));
  
  localStorage.setItem("hoennTeam", JSON.stringify(teamData));
  localStorage.setItem("hoennTeamConfirmed", "true");
  
  actualizarSlots();
});

// ==========================================
// INICIALIZACIÓN
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  // Limpiar memoria de batallas locales previas
  localStorage.removeItem('localTeamP1');
  localStorage.removeItem('localTeamP2');
  
  const savedTeam = localStorage.getItem("hoennTeam");
  const isConfirmed = localStorage.getItem("hoennTeamConfirmed") === "true";
  
  if (savedTeam && isConfirmed) {
    try {
      const teamData = JSON.parse(savedTeam);
      console.log("Equipo guardado encontrado");
    } catch (error) {
      console.error("Error cargando equipo guardado:", error);
    }
  }
  
  actualizarSlots();
});

// ==========================================
// FUNCIONES DIRECTAS DE REDIRECCIÓN
// ==========================================
window.irAVsCpu = function() {
  if (!teamConfirmed) return;
  console.log("Yendo a VS CPU...");
  localStorage.setItem('gameMode', 'cpu');
  window.location.href = "battle.html";
};

window.irAMulti = function() {
  if (!teamConfirmed) return;
  console.log("Yendo a MULTIJUGADOR...");
  localStorage.setItem('gameMode', 'multi');
  window.location.href = "lobby.html";
};

window.irAVsLocal = function() {
  if (!teamConfirmed) return;

  const p1Team = localStorage.getItem('localTeamP1');

  if (!p1Team) {
    // 1️⃣ TURNO DEL JUGADOR 1
    localStorage.setItem('localTeamP1', localStorage.getItem('hoennTeam'));

    // Limpiamos toda la pantalla para el Jugador 2
    team = new Array(6).fill(null);
    teamConfirmed = false;
    document.body.classList.remove("team-confirmed");
    document.getElementById('confirm-team-btn').textContent = "Confirmar equipo";
    document.getElementById('confirm-team-btn').classList.remove("desconfirmar");
    document.getElementById('mode-controls').style.display = 'none';
    document.getElementById('team-message').classList.add("hidden");
    
    // Reactivamos las tarjetas para poder hacer clic de nuevo
    document.querySelectorAll(".pokemon-card").forEach(card => {
      card.style.opacity = "1";
      card.style.pointerEvents = "auto";
      card.classList.remove("selected"); 
    });

    actualizarSlots();
    
    // Cambiamos el título
    const titulo = document.querySelector('.screen h1');
    if(titulo) titulo.textContent = "Pokédex (JUGADOR 2)";
    
    alert("¡Equipo del JUGADOR 1 listo! Pásale el dispositivo al JUGADOR 2 para que arme su equipo.");

  } else {
    // 2️⃣ TURNO DEL JUGADOR 2
    localStorage.setItem('localTeamP2', localStorage.getItem('hoennTeam'));
    localStorage.setItem('gameMode', 'local');
    
    // Saltamos a la nueva arena de pantalla dividida
    window.location.href = "battle_local.html";
  }
};