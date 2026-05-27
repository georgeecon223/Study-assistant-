/* ── Storage helpers ──────────────────────────────────────── */
const S = {
  get: (k, def = null) => { try { const v = localStorage.getItem('li_' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set: (k, v) => { try { localStorage.setItem('li_' + k, JSON.stringify(v)); } catch {} },
};

/* ── State ────────────────────────────────────────────────── */
const state = {
  tab: 'dashboard',
  settings: S.get('settings', { name: '', apiKey: '', incomeGoal: 5000 }),
  habits: S.get('habits', {}),
  intentions: S.get('intentions', { 1: '', 2: '', 3: '' }),
  workoutType: S.get('workoutType', {}),
  exercises: S.get('exercises', {}),
  workoutHistory: S.get('workoutHistory', []),
  currentBook: S.get('currentBook', { title: '', author: '', totalPages: 0 }),
  readingLog: S.get('readingLog', []),
  notes: S.get('notes', {}),
  incomeLog: S.get('incomeLog', []),
  chatHistory: S.get('chatHistory', []),
  pomodoroState: { running: false, mode: 'work', elapsed: 0, sessions: 0, intervalId: null },
};

const today = () => new Date().toISOString().slice(0, 10);

/* ── Habit definitions ────────────────────────────────────── */
const HABITS = {
  mind: [
    { id: 'morning_routine', label: 'Morning routine completed' },
    { id: 'no_phone',        label: 'No phone first 30 minutes' },
    { id: 'meditation',      label: 'Meditation / breathing (5 min)' },
    { id: 'cold_shower',     label: 'Cold shower' },
    { id: 'journal',         label: 'Journaled today' },
  ],
  body: [
    { id: 'workout',   label: 'Workout completed' },
    { id: 'sleep_8',   label: '7-8 hours of sleep' },
    { id: 'water_3l',  label: '3L of water' },
    { id: 'no_junk',   label: 'No junk food' },
    { id: 'steps_10k', label: '10,000 steps' },
  ],
  knowledge: [
    { id: 'reading',     label: 'Read 30+ minutes' },
    { id: 'learn_new',   label: 'Learned something new' },
    { id: 'review_notes',label: 'Reviewed notes / flashcards' },
    { id: 'applied',     label: 'Applied something learned' },
  ],
  money: [
    { id: 'side_hustle',    label: 'Worked on income source' },
    { id: 'no_impulse',     label: 'Zero impulse purchases' },
    { id: 'money_learning', label: 'Studied business / money / investing' },
    { id: 'outreach',       label: 'Made a sales / networking move' },
    { id: 'fin_review',     label: 'Reviewed finances / expenses' },
  ],
};

/* ── Habit helpers ────────────────────────────────────────── */
function getHabitsForDay(date) {
  return state.habits[date] || {};
}
function toggleHabit(pillar, id) {
  const d = today();
  if (!state.habits[d]) state.habits[d] = {};
  if (!state.habits[d][pillar]) state.habits[d][pillar] = {};
  state.habits[d][pillar][id] = !state.habits[d][pillar][id];
  S.set('habits', state.habits);
}
function pillarProgress(pillar, date) {
  const dayHabits = getHabitsForDay(date)[pillar] || {};
  const total = HABITS[pillar].length;
  const done = Object.values(dayHabits).filter(Boolean).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
function overallProgress(date) {
  const pillars = ['mind', 'body', 'knowledge', 'money'];
  let total = 0, done = 0;
  pillars.forEach(p => { const pr = pillarProgress(p, date); total += pr.total; done += pr.done; });
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/* ── Streak calculation ───────────────────────────────────── */
function calcStreak() {
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const dateStr = d.toISOString().slice(0, 10);
    const { pct } = overallProgress(dateStr);
    if (pct >= 50) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else if (i === 0) {
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

/* ── Pomodoro ─────────────────────────────────────────────── */
const POMO = { work: 25 * 60, short: 5 * 60, long: 15 * 60 };
const pomo = state.pomodoroState;

function pomoSeconds() {
  const total = pomo.mode === 'work' ? POMO.work : pomo.mode === 'short' ? POMO.short : POMO.long;
  return total - pomo.elapsed;
}
function pomoFmt() {
  const s = Math.max(0, pomoSeconds());
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function pomoDashOffset() {
  const total = pomo.mode === 'work' ? POMO.work : pomo.mode === 'short' ? POMO.short : POMO.long;
  const r = 82;
  const circ = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, 1 - pomo.elapsed / total));
  return circ * (1 - frac);
}
function startPomo() {
  if (pomo.running) return;
  pomo.running = true;
  pomo.intervalId = setInterval(() => {
    pomo.elapsed++;
    const total = pomo.mode === 'work' ? POMO.work : pomo.mode === 'short' ? POMO.short : POMO.long;
    if (pomo.elapsed >= total) {
      clearInterval(pomo.intervalId);
      pomo.running = false;
      if (pomo.mode === 'work') {
        pomo.sessions++;
        logFocusSession();
      }
      pomo.elapsed = 0;
      pomo.mode = pomo.mode === 'work' ? 'short' : 'work';
    }
    updateTimerDisplay();
  }, 1000);
  updateTimerDisplay();
}
function pausePomo() {
  pomo.running = false;
  clearInterval(pomo.intervalId);
  updateTimerDisplay();
}
function resetPomo() {
  pomo.running = false;
  clearInterval(pomo.intervalId);
  pomo.elapsed = 0;
  updateTimerDisplay();
}
function setPomoMode(mode) {
  pausePomo();
  pomo.mode = mode;
  pomo.elapsed = 0;
  updateTimerDisplay();
}
function updateTimerDisplay() {
  const t = document.getElementById('timer-time');
  const m = document.getElementById('timer-mode-label');
  const ring = document.getElementById('timer-ring-fill');
  const startBtn = document.getElementById('pomo-start');
  const pauseBtn = document.getElementById('pomo-pause');
  const sesEl = document.getElementById('pomo-sessions');
  const minsEl = document.getElementById('pomo-mins');
  if (t) t.textContent = pomoFmt();
  if (m) m.textContent = pomo.mode === 'work' ? 'FOCUS' : pomo.mode === 'short' ? 'BREAK' : 'LONG BREAK';
  if (ring) {
    const r = 82;
    const circ = 2 * Math.PI * r;
    ring.style.strokeDasharray = circ;
    ring.style.strokeDashoffset = pomoDashOffset();
    ring.style.stroke = pomo.mode === 'work' ? 'var(--mind)' : 'var(--body)';
  }
  if (startBtn) startBtn.style.display = pomo.running ? 'none' : '';
  if (pauseBtn) pauseBtn.style.display = pomo.running ? '' : 'none';
  if (sesEl) sesEl.textContent = pomo.sessions;
  if (minsEl) minsEl.textContent = Math.round(pomo.sessions * 25);
}
function logFocusSession() {
  const sessions = S.get('focusSessions', []);
  sessions.push({ date: today(), duration: 25 });
  S.set('focusSessions', sessions);
}
function todayFocusStats() {
  const sessions = S.get('focusSessions', []);
  const todaySessions = sessions.filter(s => s.date === today());
  return { count: todaySessions.length, mins: todaySessions.reduce((a, s) => a + s.duration, 0) };
}

/* ── Workout helpers ──────────────────────────────────────── */
function getWorkoutType() { return state.workoutType[today()] || ''; }
function setWorkoutType(type) {
  state.workoutType[today()] = type;
  S.set('workoutType', state.workoutType);
}
function getExercises() { return state.exercises[today()] || []; }
function setExercises(list) {
  state.exercises[today()] = list;
  S.set('exercises', state.exercises);
}
function saveWorkout() {
  const exList = readExerciseInputs();
  const type = getWorkoutType();
  if (!type && exList.length === 0) return;
  const history = state.workoutHistory;
  const existing = history.findIndex(w => w.date === today());
  const entry = { date: today(), type, exercises: exList };
  if (existing >= 0) history[existing] = entry;
  else history.unshift(entry);
  state.workoutHistory = history.slice(0, 30);
  S.set('workoutHistory', state.workoutHistory);
  setExercises(exList);
}
function readExerciseInputs() {
  const rows = document.querySelectorAll('.exercise-data-row');
  const list = [];
  rows.forEach(row => {
    const name = row.querySelector('.ex-name')?.value?.trim();
    if (name) list.push({
      name,
      sets: row.querySelector('.ex-sets')?.value || '',
      reps: row.querySelector('.ex-reps')?.value || '',
      weight: row.querySelector('.ex-weight')?.value || '',
    });
  });
  return list;
}

/* ── Reading helpers ──────────────────────────────────────── */
function logReading(pages) {
  if (!pages || pages <= 0) return;
  const log = state.readingLog;
  const existing = log.findIndex(r => r.date === today());
  if (existing >= 0) log[existing].pages += parseInt(pages);
  else log.unshift({ date: today(), pages: parseInt(pages), book: state.currentBook.title });
  state.readingLog = log.slice(0, 60);
  S.set('readingLog', state.readingLog);
}
function totalPagesRead() { return state.readingLog.reduce((a, r) => a + r.pages, 0); }

/* ── Income helpers ───────────────────────────────────────── */
function monthlyIncome() {
  const m = today().slice(0, 7);
  return state.incomeLog.filter(e => e.date.startsWith(m)).reduce((a, e) => a + e.amount, 0);
}
function addIncome(source, amount) {
  if (!source || !amount) return;
  state.incomeLog.unshift({ date: today(), source, amount: parseFloat(amount) });
  S.set('incomeLog', state.incomeLog);
}

/* ── Date helpers ─────────────────────────────────────────── */
function formatDate(d) {
  return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function weekDays() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}
function greetingText() {
  const h = new Date().getHours();
  const name = state.settings.name ? `, ${state.settings.name}` : '';
  if (h < 12) return `Good morning${name}.`;
  if (h < 17) return `Good afternoon${name}.`;
  return `Good evening${name}.`;
}

/* ── AI Coach ─────────────────────────────────────────────── */
async function sendCoachMessage(userMsg) {
  const apiKey = state.settings.apiKey;
  if (!apiKey) return '⚠️ Add your Anthropic API key in Settings first.';

  const stats = buildStatsForCoach();
  const systemPrompt = `You are a relentless, no-nonsense personal performance coach. Your client is working on four pillars:

1. MIND — focus, discipline, mental toughness
2. BODY — fitness, nutrition, recovery
3. KNOWLEDGE — continuous learning, skill-building
4. MONEY — income, wealth-building, execution

Current client stats:
${stats}

Be direct, specific, and motivating. No filler, no generic advice. Push them hard but smart. Keep responses concise (under 200 words unless they ask for a detailed plan). Use line breaks for readability. Address them by name if available.`;

  const messages = [
    ...state.chatHistory.slice(-8).map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMsg },
  ];

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 600,
        system: systemPrompt,
        messages,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return `Error ${res.status}: ${err.error?.message || 'API request failed.'}`;
    }
    const data = await res.json();
    return data.content?.[0]?.text || 'No response.';
  } catch (e) {
    return `Network error: ${e.message}`;
  }
}

function buildStatsForCoach() {
  const d = today();
  const streak = calcStreak();
  const overall = overallProgress(d);
  const focus = todayFocusStats();
  const income = monthlyIncome();
  const goal = state.settings.incomeGoal || 0;
  const pillars = ['mind', 'body', 'knowledge', 'money'].map(p => {
    const pr = pillarProgress(p, d);
    return `  ${p.toUpperCase()}: ${pr.done}/${pr.total} habits done (${pr.pct}%)`;
  }).join('\n');

  return `Name: ${state.settings.name || 'Not set'}
Date: ${d}
Current streak: ${streak} days
Today's overall habit completion: ${overall.pct}%
Pillar breakdown:\n${pillars}
Focus sessions today: ${focus.count} (${focus.mins} min)
Monthly income: $${income.toFixed(0)} / $${goal} goal
Current book: ${state.currentBook.title || 'None set'}
Total pages read: ${totalPagesRead()}`;
}

/* ── Renderers ────────────────────────────────────────────── */
function renderHabits(pillar) {
  const d = today();
  const dayHabits = getHabitsForDay(d)[pillar] || {};
  return HABITS[pillar].map(h => {
    const checked = !!dayHabits[h.id];
    return `<div class="habit-item ${checked ? 'checked ' + pillar : ''}" data-pillar="${pillar}" data-id="${h.id}">
      <div class="habit-check">${checked ? '✓' : ''}</div>
      <span class="habit-text">${h.label}</span>
    </div>`;
  }).join('');
}

function renderDashboard() {
  const d = today();
  const streak = calcStreak();
  const days = weekDays();
  const weekGridHtml = days.map(day => {
    const { pct } = overallProgress(day);
    const isToday = day === d;
    const cls = pct >= 80 ? 'full' : pct >= 40 ? 'partial' : '';
    const label = new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1);
    return `<div class="week-day">
      <div class="week-day-label">${label}</div>
      <div class="week-dot ${cls} ${isToday ? 'today' : ''}"></div>
    </div>`;
  }).join('');

  const pillars = ['mind', 'body', 'knowledge', 'money'];
  const pillarNames = { mind: 'Mind', body: 'Body', knowledge: 'Knowledge', money: 'Money' };
  const pillarCards = pillars.map(p => {
    const pr = pillarProgress(p, d);
    return `<div class="pillar-card ${p}" data-goto="${p}">
      <div class="pillar-header">
        <span class="pillar-name">${pillarNames[p]}</span>
        <span class="pillar-pct">${pr.pct}%</span>
      </div>
      <div class="pillar-progress-bar"><div class="pillar-progress-fill" style="width:${pr.pct}%"></div></div>
      <div class="pillar-done">${pr.done} / ${pr.total} habits</div>
    </div>`;
  }).join('');

  const focus = todayFocusStats();
  const income = monthlyIncome();
  const goal = state.settings.incomeGoal || 5000;

  return `
    <div class="dashboard-greeting">
      <h1>${greetingText()}</h1>
      <div class="date">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>
    </div>

    <div class="pillar-grid">${pillarCards}</div>

    <div class="card">
      <div class="card-header"><span class="card-title">This Week</span></div>
      <div class="weekly-grid">${weekGridHtml}</div>
    </div>

    <div class="stat-row">
      <div class="stat-block">
        <div class="stat-val" style="color:var(--mind)">${focus.count}</div>
        <div class="stat-lbl">Focus Sessions</div>
      </div>
      <div class="stat-block">
        <div class="stat-val" style="color:var(--body)">${focus.mins}</div>
        <div class="stat-lbl">Focus Minutes</div>
      </div>
      <div class="stat-block">
        <div class="stat-val" style="color:var(--money)">$${income.toFixed(0)}</div>
        <div class="stat-lbl">Month Income</div>
      </div>
      <div class="stat-block">
        <div class="stat-val" style="color:var(--knowledge)">${totalPagesRead()}</div>
        <div class="stat-lbl">Pages Read</div>
      </div>
    </div>
  `;
}

function renderMind() {
  const r = 82;
  const circ = 2 * Math.PI * r;
  return `
    <div class="card">
      <div class="card-header"><span class="card-title mind">Pomodoro Timer</span></div>
      <div class="pomodoro-wrap">
        <div class="timer-mode-toggle">
          <button class="mode-pill ${pomo.mode === 'work' ? 'active' : ''}" data-mode="work">Focus 25</button>
          <button class="mode-pill ${pomo.mode === 'short' ? 'active' : ''}" data-mode="short">Break 5</button>
          <button class="mode-pill ${pomo.mode === 'long' ? 'active' : ''}" data-mode="long">Long 15</button>
        </div>
        <div class="timer-ring-wrap">
          <svg class="timer-ring-svg" viewBox="0 0 180 180">
            <circle class="timer-ring-bg" cx="90" cy="90" r="${r}"/>
            <circle id="timer-ring-fill" class="timer-ring-fill" cx="90" cy="90" r="${r}"
              stroke-dasharray="${circ}" stroke-dashoffset="${pomoDashOffset()}"/>
          </svg>
          <div class="timer-display">
            <div class="timer-time" id="timer-time">${pomoFmt()}</div>
            <div class="timer-mode" id="timer-mode-label">${pomo.mode === 'work' ? 'FOCUS' : 'BREAK'}</div>
          </div>
        </div>
        <div class="timer-controls">
          <button class="timer-btn start" id="pomo-start" ${pomo.running ? 'style="display:none"' : ''}>Start</button>
          <button class="timer-btn pause" id="pomo-pause" ${pomo.running ? '' : 'style="display:none"'}>Pause</button>
          <button class="timer-btn reset" id="pomo-reset">Reset</button>
        </div>
        <div class="session-stats">
          <div>
            <div class="session-stat-val" id="pomo-sessions">${pomo.sessions}</div>
            <div class="session-stat-label">Sessions</div>
          </div>
          <div>
            <div class="session-stat-val" id="pomo-mins">${pomo.sessions * 25}</div>
            <div class="session-stat-label">Minutes</div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title mind">Today's Top 3 Intentions</span></div>
      <div class="intentions-list">
        ${[1,2,3].map(n => `<div class="intention-row">
          <div class="intention-num">${n}</div>
          <input class="intention-input" data-n="${n}" type="text" placeholder="What must get done today?" value="${escHtml(state.intentions[n] || '')}">
        </div>`).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title mind">Mind Habits</span></div>
      <div class="habit-list" id="mind-habits">${renderHabits('mind')}</div>
    </div>
  `;
}

function renderBody() {
  const wType = getWorkoutType();
  const exList = getExercises();
  const types = ['Push', 'Pull', 'Legs', 'Cardio', 'Full Body', 'Rest'];
  const typeButtons = types.map(t => {
    const key = t.toLowerCase().replace(' ', '_');
    const active = wType === key;
    return `<button class="workout-type-btn ${active ? 'active ' + key : ''}" data-wtype="${key}">${t}</button>`;
  }).join('');

  const exerciseRows = exList.length > 0
    ? exList.map((e, i) => `<div class="exercise-data-row">
        <input class="ex-name" placeholder="Exercise" value="${escHtml(e.name)}">
        <input class="ex-sets" placeholder="Sets" type="number" value="${e.sets}" min="1">
        <input class="ex-reps" placeholder="Reps" type="number" value="${e.reps}" min="1">
        <input class="ex-weight" placeholder="lbs/kg" type="number" value="${e.weight}" min="0" step="2.5">
        <button class="remove-btn" data-remove-ex="${i}">✕</button>
      </div>`).join('')
    : '';

  const historyHtml = state.workoutHistory.slice(0, 5).map(w => {
    const typeLabel = w.type.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
    return `<div class="workout-entry">
      <div>
        <div class="workout-entry-type ${w.type}">${typeLabel}</div>
        <div class="workout-entry-date">${formatDate(w.date)}</div>
      </div>
      <div class="workout-entry-sets">${w.exercises.length} exercises</div>
    </div>`;
  }).join('') || '<div class="empty-state">No workouts logged yet</div>';

  return `
    <div class="card">
      <div class="card-header"><span class="card-title body">Today's Workout</span></div>
      <div class="workout-type-grid">${typeButtons}</div>
      ${wType && wType !== 'rest' ? `
        <div class="exercise-headers">
          <span>Exercise</span><span>Sets</span><span>Reps</span><span>Weight</span><span></span>
        </div>
        <div class="exercise-log" id="exercise-log">
          ${exerciseRows}
        </div>
        <button class="btn-add" id="add-exercise" style="margin-top:10px">+ Add Exercise</button>
        <button class="btn btn-body btn-sm" id="save-workout" style="margin-top:10px">Save Workout</button>
      ` : ''}
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title body">Body Habits</span></div>
      <div class="habit-list" id="body-habits">${renderHabits('body')}</div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title body">Recent Workouts</span></div>
      <div class="workout-history">${historyHtml}</div>
    </div>
  `;
}

function renderKnowledge() {
  const book = state.currentBook;
  const todayNotes = state.notes[today()] || '';
  const logHtml = state.readingLog.slice(0, 7).map(r =>
    `<div class="reading-entry">
      <span class="reading-entry-date">${formatDate(r.date)}</span>
      <span class="reading-entry-pages">${r.pages} pages</span>
    </div>`
  ).join('') || '<div class="empty-state">No reading logged yet</div>';

  return `
    <div class="card">
      <div class="card-header"><span class="card-title knowledge">Current Book / Course</span></div>
      ${book.title ? `
        <div class="reading-hero">
          <div class="book-icon">📖</div>
          <div class="book-info">
            <div class="book-title-display">${escHtml(book.title)}</div>
            <div class="book-author-display">${escHtml(book.author || 'Unknown author')}</div>
            <div class="book-pages-display">${totalPagesRead()} pages read total</div>
          </div>
          <button class="btn btn-ghost btn-sm" id="change-book">Change</button>
        </div>
      ` : ''}
      <div id="book-form" style="${book.title ? 'display:none' : ''}">
        <div class="two-col">
          <div class="form-group"><label>Title</label><input id="book-title" value="${escHtml(book.title)}" placeholder="Book or course title"></div>
          <div class="form-group"><label>Author</label><input id="book-author" value="${escHtml(book.author || '')}" placeholder="Author"></div>
        </div>
        <button class="btn btn-know btn-sm" id="save-book">Save</button>
      </div>

      <div class="section-divider"></div>

      <div class="form-group">
        <label>Pages Read Today</label>
        <div class="row">
          <input type="number" id="pages-today" placeholder="e.g. 20" min="1" style="flex:1">
          <button class="btn btn-know btn-sm" id="log-reading">Log</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title knowledge">Today's Key Insights</span></div>
      <textarea class="notes-area" id="today-notes" placeholder="What did you learn today? Key ideas, insights, takeaways...">${escHtml(todayNotes)}</textarea>
      <button class="btn btn-know btn-sm" id="save-notes" style="margin-top:8px">Save Notes</button>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title knowledge">Knowledge Habits</span></div>
      <div class="habit-list" id="knowledge-habits">${renderHabits('knowledge')}</div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title knowledge">Reading Log</span></div>
      <div class="reading-log">${logHtml}</div>
    </div>
  `;
}

function renderMoney() {
  const income = monthlyIncome();
  const goal = parseFloat(state.settings.incomeGoal) || 5000;
  const pct = Math.min(100, Math.round((income / goal) * 100));

  const logHtml = state.incomeLog.slice(0, 8).map(e =>
    `<div class="income-entry">
      <div>
        <div class="income-source">${escHtml(e.source)}</div>
        <div class="income-date">${formatDate(e.date)}</div>
      </div>
      <div class="income-right">
        <div class="income-amount">+$${e.amount.toFixed(2)}</div>
      </div>
    </div>`
  ).join('') || '<div class="empty-state">No income logged yet. Go make money.</div>';

  return `
    <div class="money-goal-card">
      <div class="money-goal-label">This Month's Revenue</div>
      <div class="money-goal-row">
        <div class="money-current">$${income.toFixed(0)}</div>
        <div class="money-goal-of">of <span class="money-goal-total">$${goal.toFixed(0)}</span> goal</div>
      </div>
      <div class="money-progress-bar"><div class="money-progress-fill" style="width:${pct}%"></div></div>
      <div class="money-pct">${pct}% of goal</div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title money">Log Income</span></div>
      <div class="income-form">
        <input id="income-source" placeholder="Source (freelance, sales, etc.)" style="background:var(--bg-raised);border:1px solid var(--border);border-radius:6px;padding:10px;color:var(--text);font-size:0.88rem;">
        <input id="income-amount" type="number" placeholder="$0.00" min="0" step="0.01" style="background:var(--bg-raised);border:1px solid var(--border);border-radius:6px;padding:10px;color:var(--text);font-size:0.88rem;">
      </div>
      <button class="btn btn-money btn-sm" id="add-income" style="margin-top:8px;width:100%">+ Add Income</button>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title money">Money Habits</span></div>
      <div class="habit-list" id="money-habits">${renderHabits('money')}</div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title money">Income Log</span></div>
      <div class="income-log">${logHtml}</div>
    </div>
  `;
}

function renderCoach() {
  const hasKey = !!state.settings.apiKey;
  const chatHtml = state.chatHistory.map(m =>
    `<div class="chat-msg ${m.role === 'user' ? 'user' : 'coach'}">${escHtml(m.content)}</div>`
  ).join('');

  const quickPrompts = [
    "Give me today's game plan",
    "I need motivation right now",
    "What should I focus on this week?",
    "Review my progress and be brutal",
    "How do I level up my income?",
    "Optimal morning routine for performance",
  ];

  return `
    <div class="card">
      <div class="coach-intro">
        <div class="coach-avatar">🎯</div>
        <div class="coach-name">Your Performance Coach</div>
        <div class="coach-desc">Powered by Claude AI · Knows your stats · No excuses</div>
      </div>
    </div>

    ${!hasKey ? `
      <div class="api-key-notice">
        <p>Add your Anthropic API key in Settings to unlock the AI coach.</p>
        <button class="btn btn-primary" id="open-settings-from-coach">Open Settings</button>
      </div>
    ` : `
      <div class="card" style="flex:1">
        <div class="quick-prompts">
          ${quickPrompts.map(p => `<button class="quick-prompt-btn" data-prompt="${escAttr(p)}">${p}</button>`).join('')}
        </div>
        <div class="chat-container">
          <div class="chat-messages" id="chat-messages">
            ${chatHtml || '<div class="chat-msg system">Start a conversation. Your coach is ready.</div>'}
          </div>
          <div class="chat-input-row">
            <textarea class="chat-input" id="chat-input" placeholder="Ask your coach anything..." rows="1"></textarea>
            <button class="chat-send-btn" id="chat-send">Send</button>
          </div>
        </div>
      </div>
    `}
  `;
}

/* ── Render dispatcher ────────────────────────────────────── */
function render() {
  const main = document.getElementById('main-content');
  const tab = state.tab;
  let html = '';
  if (tab === 'dashboard') html = renderDashboard();
  else if (tab === 'mind')  html = renderMind();
  else if (tab === 'body')  html = renderBody();
  else if (tab === 'knowledge') html = renderKnowledge();
  else if (tab === 'money') html = renderMoney();
  else if (tab === 'coach') html = renderCoach();
  main.innerHTML = html;

  updateStreakDisplay();
  bindEvents();
  if (tab === 'mind') updateTimerDisplay();
  if (tab === 'coach') scrollChatBottom();
}

function updateStreakDisplay() {
  const el = document.getElementById('streak-count');
  if (el) el.textContent = calcStreak();
}

function scrollChatBottom() {
  const chat = document.getElementById('chat-messages');
  if (chat) chat.scrollTop = chat.scrollHeight;
}

/* ── Event binding ────────────────────────────────────────── */
function bindEvents() {
  const on = (sel, ev, fn) => document.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn));

  // Habits
  document.querySelectorAll('.habit-item').forEach(el => {
    el.addEventListener('click', () => {
      const { pillar, id } = el.dataset;
      toggleHabit(pillar, id);
      el.classList.toggle('checked');
      el.classList.toggle(pillar);
      const check = el.querySelector('.habit-check');
      if (check) check.textContent = el.classList.contains('checked') ? '✓' : '';
      updateStreakDisplay();
    });
  });

  // Pillar cards → navigate
  document.querySelectorAll('[data-goto]').forEach(el => {
    el.addEventListener('click', () => switchTab(el.dataset.goto));
  });

  // Pomodoro
  const pomoStart = document.getElementById('pomo-start');
  const pomoPause = document.getElementById('pomo-pause');
  const pomoReset = document.getElementById('pomo-reset');
  if (pomoStart) pomoStart.addEventListener('click', startPomo);
  if (pomoPause) pomoPause.addEventListener('click', pausePomo);
  if (pomoReset) pomoReset.addEventListener('click', resetPomo);
  document.querySelectorAll('.mode-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      setPomoMode(btn.dataset.mode);
      document.querySelectorAll('.mode-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Intentions
  document.querySelectorAll('.intention-input').forEach(inp => {
    inp.addEventListener('input', () => {
      state.intentions[inp.dataset.n] = inp.value;
      S.set('intentions', state.intentions);
    });
  });

  // Workout type
  document.querySelectorAll('.workout-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setWorkoutType(btn.dataset.wtype);
      render();
    });
  });

  // Add exercise
  const addEx = document.getElementById('add-exercise');
  if (addEx) addEx.addEventListener('click', () => {
    const log = document.getElementById('exercise-log');
    if (!log) return;
    const row = document.createElement('div');
    row.className = 'exercise-data-row';
    row.innerHTML = `<input class="ex-name" placeholder="Exercise">
      <input class="ex-sets" placeholder="Sets" type="number" min="1">
      <input class="ex-reps" placeholder="Reps" type="number" min="1">
      <input class="ex-weight" placeholder="lbs/kg" type="number" min="0" step="2.5">
      <button class="remove-btn">✕</button>`;
    row.querySelector('.remove-btn').addEventListener('click', () => row.remove());
    log.appendChild(row);
    row.querySelector('.ex-name').focus();
  });

  // Remove exercise
  document.querySelectorAll('[data-remove-ex]').forEach(btn => {
    btn.addEventListener('click', () => btn.closest('.exercise-data-row').remove());
  });

  // Save workout
  const saveW = document.getElementById('save-workout');
  if (saveW) saveW.addEventListener('click', () => { saveWorkout(); render(); });

  // Book save
  const saveBook = document.getElementById('save-book');
  if (saveBook) saveBook.addEventListener('click', () => {
    const title = document.getElementById('book-title')?.value?.trim();
    const author = document.getElementById('book-author')?.value?.trim();
    if (title) {
      state.currentBook = { title, author, totalPages: 0 };
      S.set('currentBook', state.currentBook);
      render();
    }
  });
  const changeBook = document.getElementById('change-book');
  if (changeBook) changeBook.addEventListener('click', () => {
    const form = document.getElementById('book-form');
    const hero = document.querySelector('.reading-hero');
    if (form) form.style.display = '';
    if (hero) hero.style.display = 'none';
  });

  // Log reading
  const logRead = document.getElementById('log-reading');
  if (logRead) logRead.addEventListener('click', () => {
    const pages = document.getElementById('pages-today')?.value;
    if (pages) { logReading(pages); render(); }
  });

  // Save notes
  const saveNotes = document.getElementById('save-notes');
  if (saveNotes) saveNotes.addEventListener('click', () => {
    const notes = document.getElementById('today-notes')?.value || '';
    state.notes[today()] = notes;
    S.set('notes', state.notes);
    showToast('Notes saved');
  });

  // Add income
  const addInc = document.getElementById('add-income');
  if (addInc) addInc.addEventListener('click', () => {
    const source = document.getElementById('income-source')?.value?.trim();
    const amount = document.getElementById('income-amount')?.value;
    if (source && amount) { addIncome(source, amount); render(); }
  });

  // Coach
  const chatSend = document.getElementById('chat-send');
  const chatInput = document.getElementById('chat-input');
  if (chatSend && chatInput) {
    chatSend.addEventListener('click', () => submitChat());
    chatInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitChat(); } });
  }
  document.querySelectorAll('.quick-prompt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (chatInput) chatInput.value = btn.dataset.prompt;
      submitChat();
    });
  });
  const openSettings = document.getElementById('open-settings-from-coach');
  if (openSettings) openSettings.addEventListener('click', openSettingsModal);
}

async function submitChat() {
  const input = document.getElementById('chat-input');
  const msg = input?.value?.trim();
  if (!msg) return;
  input.value = '';

  state.chatHistory.push({ role: 'user', content: msg });
  S.set('chatHistory', state.chatHistory);

  const chat = document.getElementById('chat-messages');
  if (chat) {
    chat.innerHTML += `<div class="chat-msg user">${escHtml(msg)}</div>`;
    chat.innerHTML += `<div class="chat-msg thinking"><span class="dot-anim">Thinking</span></div>`;
    scrollChatBottom();
  }

  const sendBtn = document.getElementById('chat-send');
  if (sendBtn) sendBtn.disabled = true;

  const reply = await sendCoachMessage(msg);

  state.chatHistory.push({ role: 'assistant', content: reply });
  S.set('chatHistory', state.chatHistory);

  const thinking = chat?.querySelector('.thinking');
  if (thinking) thinking.remove();
  if (chat) {
    chat.innerHTML += `<div class="chat-msg coach">${escHtml(reply)}</div>`;
    scrollChatBottom();
  }
  if (sendBtn) sendBtn.disabled = false;
}

/* ── Settings modal ───────────────────────────────────────── */
function openSettingsModal() {
  const modal = document.getElementById('settings-modal');
  if (!modal) return;
  document.getElementById('setting-name').value = state.settings.name || '';
  document.getElementById('setting-apikey').value = state.settings.apiKey || '';
  document.getElementById('setting-income-goal').value = state.settings.incomeGoal || '';
  modal.style.display = 'flex';
}
function closeSettingsModal() {
  document.getElementById('settings-modal').style.display = 'none';
}

/* ── Tab switching ────────────────────────────────────────── */
function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  render();
  window.scrollTo(0, 0);
}

/* ── Utility ──────────────────────────────────────────────── */
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escAttr(str) { return escHtml(str); }

function showToast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#222;color:#fff;padding:8px 18px;border-radius:20px;font-size:0.82rem;z-index:999;pointer-events:none;';
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2000);
}

/* ── Init ─────────────────────────────────────────────────── */
function init() {
  // Tab navigation
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Settings button
  document.getElementById('settings-btn').addEventListener('click', openSettingsModal);
  document.getElementById('settings-close').addEventListener('click', closeSettingsModal);
  document.getElementById('settings-modal').addEventListener('click', e => {
    if (e.target.id === 'settings-modal') closeSettingsModal();
  });
  document.getElementById('settings-save').addEventListener('click', () => {
    state.settings.name = document.getElementById('setting-name').value.trim();
    state.settings.apiKey = document.getElementById('setting-apikey').value.trim();
    state.settings.incomeGoal = parseFloat(document.getElementById('setting-income-goal').value) || 5000;
    S.set('settings', state.settings);
    closeSettingsModal();
    render();
    showToast('Settings saved');
  });
  document.getElementById('reset-data').addEventListener('click', () => {
    if (confirm('Reset ALL data? This cannot be undone.')) {
      ['habits','intentions','workoutType','exercises','workoutHistory','currentBook','readingLog','notes','incomeLog','chatHistory','focusSessions','settings'].forEach(k => localStorage.removeItem('li_' + k));
      location.reload();
    }
  });

  render();
}

document.addEventListener('DOMContentLoaded', init);
