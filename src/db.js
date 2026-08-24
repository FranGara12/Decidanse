// db.js - Abstracción de base de datos para la aplicación
// Soporta tanto localStorage (Modo Offline/Local) como Supabase (Modo Cloud en Tiempo Real).
// Implementación defensiva con try-catch y fallback automático a localStorage en caso de fallos de red o base de datos.

const STORAGE_KEYS = {
  AVAILABILITY: 'decidanse_availability_v2',
  ACTIVITIES: 'decidanse_activities_v2'
};

// Amigos y Colores según requerimiento del usuario
const FRIENDS = [
  { id: 'fran', name: 'Fran', color: '#10b981' },  // Verde
  { id: 'javi', name: 'Javi', color: '#ec4899' },  // Rosa
  { id: 'benja', name: 'Benja', color: '#eab308' }, // Amarillo
  { id: 'lucas', name: 'Lucas', color: '#3b82f6' }  // Azul
];

// Hacer SLOTS accesible globalmente
window.SLOTS = [
  { id: 'manana', label: 'Mañana', hours: '9:00 - 13:00' },
  { id: 'tarde', label: 'Tarde', hours: '13:00 - 19:00' },
  { id: 'noche', label: 'Noche', hours: '19:00 - 02:00' }
];

// Obtener credenciales de Supabase
let supabaseUrl = "";
let supabaseAnonKey = "";

// Intentar leer de Vite de forma segura sin provocar errores de sintaxis en el navegador directo
try {
  const env = eval("import.meta.env");
  if (env) {
    supabaseUrl = env.VITE_SUPABASE_URL || "";
    supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || "";
  }
} catch (e) {
  // Ignorar: esto ocurre cuando se carga directamente con file://
}

// CONFIGURACIÓN MANUAL DE SUPABASE:
if (!supabaseUrl) supabaseUrl = "https://tpxxgdbnvltruopyybdc.supabase.co"; // PEGA TU URL DE SUPABASE AQUÍ
if (!supabaseAnonKey) supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRweHhnZGJudmx0cnVvcHl5YmRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc1MzA0NTksImV4cCI6MjEwMzEwNjQ1OX0.f6LI33PXy3mnnqQXVdMxfxT6FDiJ-IdM7Zt1p18W3WY"; // PEGA TU ANON KEY AQUÍ

const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey && window.supabase);
let supabase = null;

if (isSupabaseConfigured) {
  try {
    supabase = window.supabase.createClient(supabaseUrl, supabaseAnonKey);
    console.log('⚡ Conectado a Supabase en modo tiempo real.');
  } catch (err) {
    console.error('Error al inicializar cliente de Supabase:', err);
  }
} else {
  console.log('📦 Supabase no configurado o CDN offline. Utilizando localStorage como fallback local.');
}

const subscribers = [];
function notifySubscribers() {
  subscribers.forEach(callback => callback());
}

// Configurar canales en tiempo real si Supabase está activo
if (isSupabaseConfigured && supabase) {
  try {
    supabase
      .channel('schema-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'availability' }, () => notifySubscribers())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'activities' }, () => notifySubscribers())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'votes' }, () => notifySubscribers())
      .subscribe();
  } catch (err) {
    console.error('Error al suscribir canales de tiempo real:', err);
  }
}

// Helper para formatear fechas a YYYY-MM-DD
window.formatDateISO = function(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Objeto db global
window.db = {
  // Inicialización de la base de datos
  async init() {
    // Inicializar siempre localStorage primero para tener listos los datos locales de prueba
    if (!localStorage.getItem(STORAGE_KEYS.AVAILABILITY)) {
      const initialAvailability = {};
      const today = new Date();
      const getTargetDate = (dayOffsetFromToday) => {
        const d = new Date();
        d.setDate(today.getDate() + dayOffsetFromToday);
        return window.formatDateISO(d);
      };

      const date1 = getTargetDate(2); // Pasado mañana
      const date2 = getTargetDate(3); // Sábado

      initialAvailability[date1] = {
        fran: { manana: false, tarde: true, noche: true },
        javi: { manana: false, tarde: true, noche: true },
        benja: { manana: false, tarde: false, noche: true },
        lucas: { manana: false, tarde: false, noche: false }
      };

      initialAvailability[date2] = {
        fran: { manana: false, tarde: false, noche: true },
        javi: { manana: false, tarde: false, noche: true },
        benja: { manana: false, tarde: false, noche: true },
        lucas: { manana: false, tarde: false, noche: true }
      };

      localStorage.setItem(STORAGE_KEYS.AVAILABILITY, JSON.stringify(initialAvailability));
    }

    if (!localStorage.getItem(STORAGE_KEYS.ACTIVITIES)) {
      const initialActivities = [
        {
          id: 'act-1',
          title: 'Asado en lo de Lucas 🍖',
          description: 'Hacemos un asadito al mediodía o noche. Cada uno lleva algo para tomar y dividimos la carne.',
          proposed_by: 'lucas',
          votes: { fran: 'up', javi: 'up', benja: 'up', lucas: 'up' },
          created_at: new Date().toISOString()
        },
        {
          id: 'act-2',
          title: 'Tarde de Play y Pizzas 🍕🎮',
          description: 'Juntada a viciar FC 26, Mortal Kombat o juegos de mesa. Pedimos unas pizzas.',
          proposed_by: 'javi',
          votes: { fran: 'up', javi: 'up', benja: null, lucas: null },
          created_at: new Date(Date.now() - 3600000).toISOString()
        }
      ];
      localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(initialActivities));
    }

    // Inicializar Supabase si está disponible
    if (isSupabaseConfigured && supabase) {
      try {
        const { data: dbFriends, error } = await supabase.from('friends').select('*');
        if (error) throw error;
        if (!dbFriends || dbFriends.length === 0) {
          await supabase.from('friends').insert(FRIENDS);
        } else {
          // Asegurar colores actualizados
          for (const f of FRIENDS) {
            await supabase.from('friends').update({ color: f.color }).eq('id', f.id);
          }
        }
      } catch (err) {
        console.warn('Supabase no pudo ser inicializado (posiblemente no existan las tablas aún). Usando modo local.', err.message);
      }
    }
  },

  // Obtener amigos
  async getFriends() {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('friends').select('*');
        if (error) throw error;
        if (data && data.length > 0) return data;
      } catch (err) {
        console.warn('Error al leer amigos en Supabase, usando locales:', err.message);
      }
    }
    return FRIENDS;
  },

  // Obtener disponibilidad
  async getAvailability() {
    if (isSupabaseConfigured && supabase) {
      try {
        const avail = {};
        const { data, error } = await supabase.from('availability').select('*').eq('is_available', true);
        if (error) throw error;
        if (data) {
          data.forEach(row => {
            const dateStr = row.availability_date;
            if (!avail[dateStr]) {
              avail[dateStr] = {};
              FRIENDS.forEach(f => {
                avail[dateStr][f.id] = { manana: false, tarde: false, noche: false };
              });
            }
            if (avail[dateStr][row.friend_id]) {
              avail[dateStr][row.friend_id][row.time_slot] = true;
            }
          });
        }
        return avail;
      } catch (err) {
        console.warn('Error al leer disponibilidad en Supabase, usando local:', err.message);
      }
    }

    const data = localStorage.getItem(STORAGE_KEYS.AVAILABILITY);
    return JSON.parse(data || '{}');
  },

  // Alternar disponibilidad
  async toggleAvailability(friendId, dateStr, slot) {
    if (isSupabaseConfigured && supabase) {
      try {
        const currentAvail = await this.getAvailability();
        const currentVal = currentAvail[dateStr]?.[friendId]?.[slot] || false;
        const nextVal = !currentVal;

        const { error } = await supabase.from('availability').upsert({
          friend_id: friendId,
          availability_date: dateStr,
          time_slot: slot,
          is_available: nextVal
        }, { onConflict: 'friend_id,availability_date,time_slot' });

        if (error) throw error;
        return this.getAvailability();
      } catch (err) {
        console.warn('Error al guardar disponibilidad en Supabase, cayendo a local:', err.message);
      }
    }

    // Fallback Local
    const avail = await this.getAvailability();
    if (!avail[dateStr]) {
      avail[dateStr] = {};
      FRIENDS.forEach(f => {
        avail[dateStr][f.id] = { manana: false, tarde: false, noche: false };
      });
    }
    
    avail[dateStr][friendId][slot] = !avail[dateStr][friendId][slot];
    localStorage.setItem(STORAGE_KEYS.AVAILABILITY, JSON.stringify(avail));
    notifySubscribers();
    return avail;
  },

  // Obtener actividades
  async getActivities() {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data: dbActs, error: errActs } = await supabase
          .from('activities')
          .select('*')
          .order('created_at', { ascending: false });
        if (errActs) throw errActs;
        
        const { data: dbVotes, error: errVotes } = await supabase.from('votes').select('*');
        if (errVotes) throw errVotes;

        const acts = dbActs || [];
        const votesMap = {};

        if (dbVotes) {
          dbVotes.forEach(v => {
            if (!votesMap[v.activity_id]) votesMap[v.activity_id] = {};
            votesMap[v.activity_id][v.friend_id] = v.vote_type;
          });
        }

        return acts.map(a => ({
          id: a.id,
          title: a.title,
          description: a.description,
          proposed_by: a.proposed_by,
          votes: votesMap[a.id] || {},
          created_at: a.created_at
        }));
      } catch (err) {
        console.warn('Error al leer actividades en Supabase, usando local:', err.message);
      }
    }

    const data = localStorage.getItem(STORAGE_KEYS.ACTIVITIES);
    return JSON.parse(data || '[]');
  },

  // Agregar actividad sugerida
  async addActivity(title, description, proposedBy) {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('activities').insert({
          title,
          description,
          proposed_by: proposedBy
        }).select().single();

        if (error) throw error;

        if (data) {
          // Autovoto del creador
          await supabase.from('votes').insert({
            activity_id: data.id,
            friend_id: proposedBy,
            vote_type: 'up'
          });
        }
        return data;
      } catch (err) {
        console.warn('Error al agregar actividad en Supabase, cayendo a local:', err.message);
      }
    }

    // Fallback Local
    const activities = await this.getActivities();
    const newActivity = {
      id: 'act-' + Math.random().toString(36).substr(2, 9),
      title,
      description,
      proposed_by: proposedBy,
      votes: {},
      created_at: new Date().toISOString()
    };
    newActivity.votes[proposedBy] = 'up';
    activities.unshift(newActivity);
    localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));
    notifySubscribers();
    return newActivity;
  },

  // Votar una actividad
  async voteActivity(activityId, friendId, voteType) {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data: existing, error: errExist } = await supabase
          .from('votes')
          .select('*')
          .eq('activity_id', activityId)
          .eq('friend_id', friendId)
          .maybeSingle();

        if (errExist) throw errExist;

        if (existing) {
          if (existing.vote_type === voteType) {
            const { error } = await supabase.from('votes').delete().eq('id', existing.id);
            if (error) throw error;
          } else {
            const { error } = await supabase.from('votes').update({ vote_type: voteType }).eq('id', existing.id);
            if (error) throw error;
          }
        } else {
          const { error } = await supabase.from('votes').insert({
            activity_id: activityId,
            friend_id: friendId,
            vote_type: voteType
          });
          if (error) throw error;
        }
        return this.getActivities();
      } catch (err) {
        console.warn('Error al votar en Supabase, cayendo a local:', err.message);
      }
    }

    // Fallback Local
    const activities = await this.getActivities();
    const actIndex = activities.findIndex(a => a.id === activityId);
    if (actIndex > -1) {
      const act = activities[actIndex];
      if (!act.votes) act.votes = {};
      if (act.votes[friendId] === voteType) {
        act.votes[friendId] = null;
      } else {
        act.votes[friendId] = voteType;
      }
      localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));
      notifySubscribers();
    }
    return activities;
  },

  // Eliminar actividad
  async deleteActivity(activityId) {
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('activities').delete().eq('id', activityId);
        if (error) throw error;
        return this.getActivities();
      } catch (err) {
        console.warn('Error al eliminar actividad en Supabase, cayendo a local:', err.message);
      }
    }

    // Fallback Local
    let activities = await this.getActivities();
    activities = activities.filter(a => a.id !== activityId);
    localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));
    notifySubscribers();
    return activities;
  },

  // Registrar suscriptor
  subscribeToChanges(callback) {
    subscribers.push(callback);
    return () => {
      const index = subscribers.indexOf(callback);
      if (index > -1) subscribers.splice(index, 1);
    };
  }
};
