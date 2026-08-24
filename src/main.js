// main.js - Lógica principal del Coordinador de Juntadas
// Accede a db, SLOTS y formatDateISO desde el ámbito global (window) configurado en db.js

// Estado de la aplicación
let friends = [];
let activeFriendId = 'fran'; // Fran por defecto (Verde)
let availability = {};
let activities = [];

// Estado del Calendario Mensual
let currentMonthDate = new Date(); // Inicializado al mes actual (primer día de este mes)
currentMonthDate.setDate(1); 
let selectedDateStr = formatDateISO(new Date()); // Por defecto selecciona el día de hoy

// Elementos del DOM
const friendSelector = document.getElementById('friend-selector');
const activeEditorName = document.getElementById('active-editor-name');
const calendarMonthYear = document.getElementById('calendar-month-year');
const calendarGrid = document.getElementById('calendar-grid');
const matchesContainer = document.getElementById('matches-container');
const activityList = document.getElementById('activity-list');
const btnProposeActivity = document.getElementById('btn-propose-activity');
const activityModal = document.getElementById('activity-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelActivity = document.getElementById('btn-cancel-activity');
const activityForm = document.getElementById('activity-form');
const syncIndicator = document.getElementById('sync-indicator');
const syncText = document.getElementById('sync-text');

// Navegación de Calendario
const btnPrevMonth = document.getElementById('btn-prev-month');
const btnNextMonth = document.getElementById('btn-next-month');

// Iconos SVG
const ICONS = {
  trash: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>`,
  thumbsUp: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>`,
  thumbsDown: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm12-3h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"/></svg>`,
  calendarCheck: `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/><path d="m9 16 2 2 4-4"/></svg>`
};

// Mostrar indicador de guardado/sincronización
function showSyncing(text = 'Sincronizando...') {
  syncText.textContent = text;
  syncIndicator.classList.add('show');
  setTimeout(() => {
    syncIndicator.classList.remove('show');
  }, 800);
}

// Formatear fechas de manera amigable
function formatFriendlyDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const daysOfWeek = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  
  return `${daysOfWeek[date.getDay()]}, ${day} de ${months[date.getMonth()]} de ${year}`;
}

// Inicializar la aplicación
async function initApp() {
  showSyncing('Cargando datos...');
  await db.init();
  friends = await db.getFriends();
  if (!friends || friends.length === 0) {
    friends = [
      { id: 'fran', name: 'Fran', color: '#10b981' },
      { id: 'javi', name: 'Javi', color: '#ec4899' },
      { id: 'benja', name: 'Benja', color: '#eab308' },
      { id: 'lucas', name: 'Lucas', color: '#3b82f6' }
    ];
  }
  availability = await db.getAvailability();
  activities = await db.getActivities();

  // Configurar listeners
  setupFriendSelector();
  setupCalendarNav();

  // Renderizar componentes
  renderCalendarGrid();
  renderDayDetailPanel();
  renderMatches();
  renderActivities();

  // Suscribirse a cambios en la base de datos (tiempo real / reactivo)
  db.subscribeToChanges(async () => {
    availability = await db.getAvailability();
    activities = await db.getActivities();
    renderCalendarGrid();
    renderDayDetailPanel();
    renderMatches();
    renderActivities();
  });
}

// Configurar el selector de amigos
function setupFriendSelector() {
  const buttons = friendSelector.querySelectorAll('.friend-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      activeFriendId = btn.getAttribute('data-friend');
      
      const activeFriend = friends.find(f => f.id === activeFriendId);
      activeEditorName.textContent = `Editando como: ${activeFriend.name}`;
      activeEditorName.style.borderColor = activeFriend.color;
      activeEditorName.style.color = activeFriend.color;
      
      // Re-renderizar calendario y detalle del día
      renderCalendarGrid();
      renderDayDetailPanel();
    });
  });
}

// Configurar la navegación de meses
function setupCalendarNav() {
  btnPrevMonth.addEventListener('click', () => {
    currentMonthDate.setMonth(currentMonthDate.getMonth() - 1);
    renderCalendarGrid();
  });

  btnNextMonth.addEventListener('click', () => {
    currentMonthDate.setMonth(currentMonthDate.getMonth() + 1);
    renderCalendarGrid();
  });
}

// Renderizar la grilla mensual del calendario
function renderCalendarGrid() {
  calendarGrid.innerHTML = '';

  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();

  // Actualizar el título de la cabecera del calendario
  const monthsSp = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  calendarMonthYear.innerText = `${monthsSp[month]} ${year}`;

  // 1. Renderizar nombres de los días de la semana
  const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  DAY_NAMES.forEach(name => {
    const cell = document.createElement('div');
    cell.className = 'day-name-cell';
    cell.innerText = name;
    calendarGrid.appendChild(cell);
  });

  // 2. Calcular límites y offsets del mes
  const firstDayIndex = new Date(year, month, 1).getDay(); // Domingo es 0, Lunes es 1
  const prevMonthDaysCount = new Date(year, month, 0).getDate();
  const currentMonthDaysCount = new Date(year, month + 1, 0).getDate();

  // Calcular días de relleno al principio (Lunes es el primer día de la grilla)
  const paddingDays = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

  // Días del mes anterior (Relleno)
  for (let i = paddingDays - 1; i >= 0; i--) {
    const dayNum = prevMonthDaysCount - i;
    const cell = document.createElement('div');
    cell.className = 'calendar-day-cell other-month';
    cell.innerHTML = `<span class="day-number">${dayNum}</span>`;
    calendarGrid.appendChild(cell);
  }

  // Días del mes actual
  for (let dayNum = 1; dayNum <= currentMonthDaysCount; dayNum++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    
    const cell = document.createElement('div');
    cell.className = 'calendar-day-cell current-month';
    
    if (dateStr === selectedDateStr) {
      cell.classList.add('selected');
    }

    // Calcular coincidencias (Perfecta o Parcial) para este día
    const dayAvail = availability[dateStr] || {};
    let hasPerfect = false;
    let hasPartial = false;

    SLOTS.forEach(slot => {
      let count = 0;
      friends.forEach(f => {
        if (dayAvail[f?.id]?.[slot.id]) count++;
      });
      if (count === 4) hasPerfect = true;
      else if (count === 3) hasPartial = true;
    });

    if (hasPerfect) cell.classList.add('has-perfect-match');
    else if (hasPartial) cell.classList.add('has-partial-match');

    // Número del día
    const numSpan = document.createElement('span');
    numSpan.className = 'day-number';
    numSpan.innerText = dayNum;
    cell.appendChild(numSpan);

    // Contenedor de mini-vistas de disponibilidad para los 3 turnos
    const previewDiv = document.createElement('div');
    previewDiv.className = 'day-slots-preview';

    SLOTS.forEach(slot => {
      const slotRow = document.createElement('div');
      slotRow.className = 'slot-preview-dots';
      slotRow.setAttribute('data-slot', slot.id);

      friends.forEach(f => {
        if (dayAvail[f.id]?.[slot.id]) {
          const dot = document.createElement('span');
          dot.className = 'slot-dot';
          dot.setAttribute('data-friend', f.id);
          slotRow.appendChild(dot);
        }
      });

      previewDiv.appendChild(slotRow);
    });

    cell.appendChild(previewDiv);

    // Al hacer clic, selecciona la fecha y actualiza el panel de detalles
    cell.addEventListener('click', () => {
      selectedDateStr = dateStr;
      
      // Quitar clase selected previa
      const currentSelected = calendarGrid.querySelector('.calendar-day-cell.selected');
      if (currentSelected) currentSelected.classList.remove('selected');
      
      cell.classList.add('selected');
      renderDayDetailPanel();
    });

    calendarGrid.appendChild(cell);
  }

  // Días del mes siguiente (Relleno hasta completar múltiplos de 7)
  const totalCells = paddingDays + currentMonthDaysCount;
  const remainingCells = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  for (let i = 1; i <= remainingCells; i++) {
    const cell = document.createElement('div');
    cell.className = 'calendar-day-cell other-month';
    cell.innerHTML = `<span class="day-number">${i}</span>`;
    calendarGrid.appendChild(cell);
  }
}

// Renderizar el editor/detalle del día seleccionado
function renderDayDetailPanel() {
  const slotsEditorList = document.getElementById('slots-editor-list');
  const selectedDayLabel = document.getElementById('selected-day-label');
  const selectedDayMeta = document.getElementById('selected-day-meta');

  if (!selectedDateStr) {
    selectedDayLabel.innerText = 'Selecciona un día';
    selectedDayMeta.innerText = 'Haz clic en una casilla del calendario para ver y editar disponibilidad';
    slotsEditorList.innerHTML = '';
    return;
  }

  selectedDayLabel.innerText = formatFriendlyDate(selectedDateStr);
  selectedDayMeta.innerText = 'Edita tu disponibilidad para los turnos de este día';
  slotsEditorList.innerHTML = '';

  const dayAvail = availability[selectedDateStr] || {};

  SLOTS.forEach(slot => {
    const card = document.createElement('div');
    card.className = 'slot-editor-card';

    const isAvailable = dayAvail[activeFriendId]?.[slot.id] || false;
    const activeFriend = friends.find(f => f.id === activeFriendId);

    // Filtrar quiénes están disponibles en este turno de esta fecha
    const availableFriends = friends.filter(f => dayAvail[f.id]?.[slot.id] === true);
    const count = availableFriends.length;

    // Redactar estado de coincidencia
    let matchText = '';
    let matchClass = 'none';
    if (count === 4) {
      matchText = '¡Todos disponibles! 🎉 Juntada perfecta';
      matchClass = 'perfect';
    } else if (count === 3) {
      const missing = friends.find(f => !availableFriends.includes(f));
      matchText = `Casi listos (Falta: ${missing.name} 😕)`;
      matchClass = 'partial';
    } else if (count === 2) {
      matchText = `${count} de 4 amigos están libres`;
    } else if (count === 1) {
      matchText = `Solo ${availableFriends[0].name} está libre`;
    } else {
      matchText = 'Nadie disponible en este turno';
    }

    card.innerHTML = `
      <div class="slot-editor-header">
        <div class="slot-editor-title">
          <strong>${slot.label}</strong>
          <small>${slot.hours}</small>
        </div>
        <button class="btn-toggle-availability ${isAvailable ? 'active-user-available' : ''}" 
                data-friend="${activeFriendId}" 
                data-slot="${slot.id}">
          ${isAvailable ? '✓ Disponible' : 'Marcar Libre'}
        </button>
      </div>
      <div class="slot-friends-avatars">
        <span class="slot-friends-label">Libres:</span>
        ${availableFriends.map(f => `
          <span class="friend-badge-dot" data-friend="${f.id}">
            <span class="badge-color-dot"></span>
            ${f.name}
          </span>
        `).join('') || '<span style="font-size:0.8rem; color:var(--text-muted);">Ninguno</span>'}
      </div>
      <div class="slot-match-summary ${matchClass}">${matchText}</div>
    `;

    // Evento de click para alternar disponibilidad en este día y turno
    const toggleBtn = card.querySelector('.btn-toggle-availability');
    toggleBtn.addEventListener('click', async () => {
      showSyncing('Guardando disponibilidad...');
      await db.toggleAvailability(activeFriendId, selectedDateStr, slot.id);
    });

    slotsEditorList.appendChild(card);
  });
}

// Calcular y renderizar todas las juntadas posibles (coincidencias a futuro ordenadas cronológicamente)
function renderMatches() {
  matchesContainer.innerHTML = '';
  const matches = [];
  const todayStr = formatDateISO(new Date());

  // Buscar todas las fechas y turnos con coincidencias (desde hoy en adelante)
  Object.entries(availability).forEach(([dateStr, dayAvail]) => {
    if (dateStr < todayStr) return; // Solo mostrar juntadas de hoy hacia el futuro

    SLOTS.forEach(slot => {
      const availableFriends = friends.filter(f => dayAvail[f.id]?.[slot.id] === true);
      const count = availableFriends.length;

      if (count >= 3) {
        matches.push({
          dateStr,
          slot: slot.label,
          slotId: slot.id,
          count,
          availableFriends,
          missingFriend: count === 3 ? friends.find(f => !availableFriends.includes(f)) : null
        });
      }
    });
  });

  // Ordenar cronológicamente (las fechas más cercanas primero)
  matches.sort((a, b) => {
    const dateCompare = a.dateStr.localeCompare(b.dateStr);
    if (dateCompare !== 0) return dateCompare;
    
    // Si es la misma fecha, ordenar por orden de turno (mañana -> tarde -> noche)
    const order = ['manana', 'tarde', 'noche'];
    return order.indexOf(a.slotId) - order.indexOf(b.slotId);
  });

  if (matches.length === 0) {
    matchesContainer.innerHTML = `
      <div class="empty-state">
        ${ICONS.calendarCheck}
        <p>Aún no hay coincidencias de horarios programadas. Selecciona fechas en el calendario y marca tu disponibilidad para ver opciones.</p>
      </div>
    `;
    return;
  }

  const listElement = document.createElement('div');
  listElement.className = 'match-list';

  matches.forEach(match => {
    const card = document.createElement('div');
    const isPerfect = match.count === 4;
    card.className = `match-card ${isPerfect ? 'perfect' : 'partial'}`;

    let matchMetaText = '';
    if (isPerfect) {
      matchMetaText = '¡Todos están libres! 🙌';
    } else {
      matchMetaText = `Falta solo: <strong>${match.missingFriend ? match.missingFriend.name : 'Alguien'}</strong> 😕`;
    }

    const friendlyDateLabel = formatFriendlyDate(match.dateStr).split(',')[1].trim(); // "5 de Septiembre de 2026"

    card.innerHTML = `
      <div class="match-info">
        <span class="match-label">${friendlyDateLabel} - ${match.slot}</span>
        <span class="match-meta">${matchMetaText}</span>
      </div>
      <div class="match-badge">${match.count}/4</div>
    `;

    // Hacer que la tarjeta de coincidencia sea interactiva (al hacer clic nos lleva a esa fecha en el calendario)
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      selectedDateStr = match.dateStr;
      
      // Ajustar mes activo si la fecha pertenece a otro mes
      const [y, m] = match.dateStr.split('-').map(Number);
      if (currentMonthDate.getFullYear() !== y || currentMonthDate.getMonth() !== (m - 1)) {
        currentMonthDate = new Date(y, m - 1, 1);
      }
      
      renderCalendarGrid();
      renderDayDetailPanel();
      
      // Hacer scroll hasta el calendario
      document.getElementById('active-editor-name').scrollIntoView({ behavior: 'smooth' });
    });

    listElement.appendChild(card);
  });

  matchesContainer.appendChild(listElement);
}

// Renderizar el tablero de propuestas de actividades
function renderActivities() {
  activityList.innerHTML = '';

  if (activities.length === 0) {
    activityList.innerHTML = `
      <div class="empty-state" style="border-style: none;">
        <p style="font-size: 0.95rem;">¿No saben qué hacer?<br>Propón una actividad para que tus amigos voten.</p>
      </div>
    `;
    return;
  }

  activities.forEach(act => {
    const card = document.createElement('div');
    card.className = 'activity-card';

    // Buscar proponente
    const proposer = friends.find(f => f.id === act.proposed_by) || { name: 'Desconocido', color: '#64748b', id: 'desconocido' };
    
    // Contar votos e identificar votantes
    let ups = 0;
    let downs = 0;
    const upvoters = [];
    const downvoters = [];

    if (act.votes) {
      Object.entries(act.votes).forEach(([friendId, type]) => {
        const friend = friends.find(f => f.id === friendId);
        if (!friend) return;
        if (type === 'up') {
          ups++;
          upvoters.push(friend.name);
        } else if (type === 'down') {
          downs++;
          downvoters.push(friend.name);
        }
      });
    }

    const hasUpvoted = act.votes?.[activeFriendId] === 'up';
    const hasDownvoted = act.votes?.[activeFriendId] === 'down';

    // Borrado solo permitido para el creador
    const isProposer = act.proposed_by === activeFriendId;
    const deleteButton = isProposer 
      ? `<button class="delete-activity-btn" data-id="${act.id}" title="Eliminar propuesta">${ICONS.trash}</button>`
      : '';

    card.innerHTML = `
      <div class="activity-card-header">
        <h3>${act.title}</h3>
        ${deleteButton}
      </div>
      ${act.description ? `<p>${act.description}</p>` : ''}
      <div class="activity-card-footer">
        <span class="proposer-tag ${proposer.id}">
          <span class="proposer-avatar"></span>
          Por ${proposer.name}
        </span>
        <div class="voting-section">
          <button class="vote-btn up ${hasUpvoted ? 'active' : ''}" data-id="${act.id}" data-type="up" title="A favor: ${upvoters.join(', ') || 'Nadie'}">
            ${ICONS.thumbsUp}
            <span>${ups}</span>
          </button>
          <button class="vote-btn down ${hasDownvoted ? 'active' : ''}" data-id="${act.id}" data-type="down" title="En contra: ${downvoters.join(', ') || 'Nadie'}">
            ${ICONS.thumbsDown}
            <span>${downs}</span>
          </button>
        </div>
      </div>
    `;

    // Listeners de votación
    const upBtn = card.querySelector('.vote-btn.up');
    const downBtn = card.querySelector('.vote-btn.down');

    upBtn.addEventListener('click', async () => {
      showSyncing('Registrando voto...');
      await db.voteActivity(act.id, activeFriendId, 'up');
    });

    downBtn.addEventListener('click', async () => {
      showSyncing('Registrando voto...');
      await db.voteActivity(act.id, activeFriendId, 'down');
    });

    if (isProposer) {
      const delBtn = card.querySelector('.delete-activity-btn');
      delBtn.addEventListener('click', async () => {
        if (confirm(`¿Estás seguro de que quieres eliminar la propuesta: "${act.title}"?`)) {
          showSyncing('Eliminando propuesta...');
          await db.deleteActivity(act.id);
        }
      });
    }

    activityList.appendChild(card);
  });
}

// Control de Modal de Sugerir Actividad
btnProposeActivity.addEventListener('click', () => {
  activityModal.classList.add('open');
  document.getElementById('activity-title').focus();
});

function closeModal() {
  activityModal.classList.remove('open');
  activityForm.reset();
}

btnCloseModal.addEventListener('click', closeModal);
btnCancelActivity.addEventListener('click', closeModal);

activityModal.addEventListener('click', (e) => {
  if (e.target === activityModal) {
    closeModal();
  }
});

activityForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('activity-title').value.trim();
  const desc = document.getElementById('activity-desc').value.trim();

  if (title) {
    showSyncing('Agregando propuesta...');
    await db.addActivity(title, desc, activeFriendId);
    closeModal();
  }
});

// Inicializar ejecución al cargar la página
initApp();
