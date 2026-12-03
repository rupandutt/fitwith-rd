export default function registerState(App) {
      const formatDateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const parseDateKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
      const shiftDateKey = (k, delta) => { const d = parseDateKey(k); d.setDate(d.getDate() + delta); return formatDateKey(d); };
      const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const toNum = (value, fallback = 0) => {
        const number = Number(value);
        return Number.isFinite(number) ? number : fallback;
      };

      const state = {
        view: 'overview',
        selectedDate: formatDateKey(),
        complianceRange: 14,
        muscleMetric: 'sets',
        bioVolumeRange: 30,
        debriefOffset: 0,
        historyFilter: 'ALL',
        collapsedExIds: new Set(),
        settings: structuredClone(App.DEFAULT_SETTINGS),
        dailyLogs: {},
        weights: {},
        templates: structuredClone(App.DEFAULT_TEMPLATES),
        favorites: structuredClone(App.DEFAULT_FAVORITES),
      };
      const charts = {};
      const runtime = { db: null, auth: null, currentUser: null, deferredInstallPrompt: null, activeStream: null, unsubs: [] };

      const destroyCharts = () => Object.keys(charts).forEach((k) => { try { charts[k]?.destroy(); } catch {} delete charts[k]; });
      const isDark = () => state.settings.theme === 'dark';
      const applyTheme = () => {
        document.documentElement.classList.toggle('dark', isDark());
        document.getElementById('icon-sun')?.classList.toggle('hidden', !isDark());
        document.getElementById('icon-moon')?.classList.toggle('hidden', isDark());
      };
      const syncDateInput = () => { const el = document.getElementById('global-date'); if (el) el.value = state.selectedDate; };

      const showToast = (msg, type = 'info') => {
        const el = document.createElement('div');
        const colors = { ok: 'bg-mint text-white', err: 'bg-brand text-white', info: 'bg-ink text-card' };
        el.className = `pointer-events-auto px-4 py-2.5 rounded-xl text-xs font-medium shadow-lg transition-all ${colors[type] || colors.info}`;
        el.textContent = msg;
        document.getElementById('toast-container')?.appendChild(el);
        setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 2800);
      };

      const openModal = (title, html, onMount) => {
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-body').innerHTML = html;
        const root = document.getElementById('modal-root');
        root.classList.remove('hidden'); root.classList.add('flex');
        if (onMount) onMount();
      };
      const closeModal = () => {
        if (runtime.activeStream) { runtime.activeStream.getTracks().forEach((t) => t.stop()); runtime.activeStream = null; }
        const root = document.getElementById('modal-root');
        root.classList.add('hidden'); root.classList.remove('flex');
      };

      const getDayLog = (dateKey) => {
        if (!state.dailyLogs[dateKey]) {
          state.dailyLogs[dateKey] = { meals: [], gym: { status: 'unlogged', duration: 0, exercises: [] }, vitals: { waterMl: 0, steps: 0, sleepHrs: 0 } };
        }
        const log = state.dailyLogs[dateKey];
        log.meals ||= [];
        log.gym ||= { status: 'unlogged', duration: 0, exercises: [] };
        log.gym.exercises ||= [];
        log.vitals ||= { waterMl: 0, steps: 0, sleepHrs: 0 };
        return log;
      };

      const getLatestWeight = () => {
        const keys = Object.keys(state.weights).sort();
        return keys.length ? Number(state.weights[keys[keys.length - 1]].weight) : Number(state.settings.startWeight || 80);
      };

      const calcBMI = (weightKg = getLatestWeight(), heightCm = state.settings.heightCm) => {
        const weight = Number(weightKg), height = Number(heightCm);
        if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(height) || height < 50 || height > 250) return null;
        return weight / ((height / 100) ** 2);
      };

      const calcAutoTargets = (s = state.settings) => {
        const start = Number(s.startWeight) || 80, target = Number(s.targetWeight) || 80;
        const calories = Math.max(1200, Math.round(Number(s.dailyCalories) || 2100));
        let phase = 'MAINTENANCE';
        if (target < start - 0.5) phase = 'CUT';
        else if (target > start + 0.5) phase = 'BULK';
        const refWeight = phase === 'CUT' ? target : getLatestWeight();
        const proMult = phase === 'CUT' ? 2.1 : phase === 'BULK' ? 1.9 : 1.8;
        const fatPct = phase === 'CUT' ? 0.25 : 0.27;
        const protein = Math.min(Math.round((calories * 0.42) / 4), Math.max(80, Math.round(refWeight * proMult)));
        const fat = Math.max(35, Math.round((calories * fatPct) / 9));
        const carbs = Math.max(40, Math.round((calories - protein * 4 - fat * 9) / 4));
        return { calories, protein, carbs, fat, phase };
      };

      const saveLocal = () => {
        try {
          localStorage.setItem(App.STORAGE_KEY, JSON.stringify({
            settings: state.settings, dailyLogs: state.dailyLogs,
            weights: state.weights, templates: state.templates, favorites: state.favorites,
          }));
          return true;
        } catch (error) {
          console.error('Could not save app data locally', error);
          showToast('Could not save locally. Free up device storage and try again.', 'err');
          return false;
        }
      };
      const loadLocal = () => {
        try {
          const raw = localStorage.getItem(App.STORAGE_KEY); if (!raw) return;
          const p = JSON.parse(raw);
          if (p.settings) state.settings = { ...App.DEFAULT_SETTINGS, ...p.settings, modules: { ...App.DEFAULT_SETTINGS.modules, ...(p.settings.modules || {}) } };
          if (p.dailyLogs) state.dailyLogs = p.dailyLogs;
          if (p.weights) state.weights = p.weights;
          if (Array.isArray(p.templates) && p.templates.length) state.templates = p.templates;
          if (Array.isArray(p.favorites)) state.favorites = p.favorites;
        } catch {}
      };

      Object.assign(App, {
        formatDateKey, parseDateKey, shiftDateKey, uid, esc, toNum, state, charts, runtime,
        destroyCharts, isDark, applyTheme, syncDateInput, showToast, openModal, closeModal,
        getDayLog, getLatestWeight, calcBMI, calcAutoTargets, saveLocal, loadLocal,
      });
    }
