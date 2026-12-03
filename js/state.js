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

      const normalizeSettings = (input = {}) => {
        const saved = input && typeof input === 'object' ? input : {};
        const hasSavedTarget = Object.prototype.hasOwnProperty.call(saved, 'targetWeight');
        const hasSavedCalories = Object.prototype.hasOwnProperty.call(saved, 'dailyCalories');
        const validSex = ['female', 'male', 'unspecified'].includes(saved.sex) ? saved.sex : App.DEFAULT_SETTINGS.sex;
        const validActivity = ['sedentary', 'light', 'moderate', 'very', 'extra'].includes(saved.activityLevel)
          ? saved.activityLevel
          : App.DEFAULT_SETTINGS.activityLevel;
        const validGoal = Object.prototype.hasOwnProperty.call(App.GOAL_PROFILES, saved.goalProfile)
          ? saved.goalProfile
          : App.DEFAULT_SETTINGS.goalProfile;
        return {
          ...App.DEFAULT_SETTINGS,
          ...saved,
          sex: validSex,
          activityLevel: validActivity,
          goalProfile: validGoal,
          targetWeightManual: typeof saved.targetWeightManual === 'boolean' ? saved.targetWeightManual : hasSavedTarget,
          dailyCaloriesManual: typeof saved.dailyCaloriesManual === 'boolean' ? saved.dailyCaloriesManual : hasSavedCalories,
          modules: { ...App.DEFAULT_SETTINGS.modules, ...(saved.modules || {}) },
          manualMacros: { ...App.DEFAULT_SETTINGS.manualMacros, ...(saved.manualMacros || {}) },
        };
      };

      const calcBMI = (weightKg = getLatestWeight(), heightCm = state.settings.heightCm) => {
        const weight = Number(weightKg), height = Number(heightCm);
        if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(height) || height < 50 || height > 250) return null;
        return weight / ((height / 100) ** 2);
      };

      const calcSuggestedTargetWeight = (s = state.settings) => {
        const currentWeight = Number(s.startWeight);
        const age = Number(s.age);
        if (!Number.isFinite(currentWeight) || currentWeight < 25 || currentWeight > 350) return null;
        if (Number.isFinite(age) && age > 0 && age < 18) return null;
        return Number(Math.max(25, currentWeight * 0.9).toFixed(1));
      };

      const estimateDailyCalories = (s = state.settings) => {
        const weight = Number(s.startWeight), height = Number(s.heightCm), age = Number(s.age);
        const activityFactors = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, extra: 1.9 };
        const activityFactor = activityFactors[s.activityLevel];
        if (!Number.isFinite(weight) || weight < 25 || weight > 350 ||
            !Number.isFinite(height) || height < 100 || height > 250 ||
            !Number.isInteger(age) || age < 18 || age > 100 || !activityFactor) return null;

        const sexAdjustment = s.sex === 'male' ? 5 : s.sex === 'female' ? -161 : -78;
        const bmr = (10 * weight) + (6.25 * height) - (5 * age) + sexAdjustment;
        const maintenance = bmr * activityFactor;
        if (maintenance <= 1200) return null;
        const deficit = Math.min(500, maintenance * 0.15);
        return Math.max(1200, Math.round((maintenance - deficit) / 50) * 50);
      };

      const calcAutoTargets = (s = state.settings) => {
        const start = Number(s.startWeight) || 80;
        const suggestedTarget = s.targetWeightManual === false ? calcSuggestedTargetWeight(s) : null;
        const target = Number(suggestedTarget ?? s.targetWeight) || 80;
        const estimatedCalories = s.dailyCaloriesManual === false ? estimateDailyCalories(s) : null;
        const calories = Math.max(1200, Math.round(Number(estimatedCalories ?? s.dailyCalories) || 2100));
        let phase = 'MAINTENANCE';
        if (target < start - 0.5) phase = 'CUT';
        else if (target > start + 0.5) phase = 'BULK';
        const refWeight = phase === 'CUT' ? target : getLatestWeight();
        const goalProfile = App.GOAL_PROFILES[s.goalProfile];
        const proMult = phase === 'CUT' ? (goalProfile?.proteinMultiplier || 1.2) : phase === 'BULK' ? 1.9 : 1.8;
        const fatPct = phase === 'CUT' ? 0.25 : 0.27;
        const autoProtein = Math.min(Math.round((calories * 0.42) / 4), Math.max(50, Math.round(refWeight * proMult)));
        const fat = Math.max(35, Math.round((calories * fatPct) / 9));
        const carbs = Math.max(40, Math.round((calories - autoProtein * 4 - fat * 9) / 4));
        const manualMacros = s.manualMacros || {};
        const useManual = (key, fallback) => {
          const value = Number(manualMacros[key]);
          return manualMacros[key] !== null && manualMacros[key] !== undefined && Number.isFinite(value) && value >= 0
            ? Math.round(value)
            : fallback;
        };
        return {
          calories, protein: useManual('protein', autoProtein), carbs: useManual('carbs', carbs),
          fat: useManual('fat', fat), phase, targetWeight: target,
        };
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
          if (p.settings) state.settings = normalizeSettings(p.settings);
          if (p.dailyLogs) state.dailyLogs = p.dailyLogs;
          if (p.weights) state.weights = p.weights;
          if (Array.isArray(p.templates) && p.templates.length) state.templates = p.templates;
          if (Array.isArray(p.favorites)) state.favorites = p.favorites;
        } catch {}
      };

      Object.assign(App, {
        formatDateKey, parseDateKey, shiftDateKey, uid, esc, toNum, state, charts, runtime,
        destroyCharts, isDark, applyTheme, syncDateInput, showToast, openModal, closeModal,
        getDayLog, getLatestWeight, calcBMI, calcAutoTargets, calcSuggestedTargetWeight, estimateDailyCalories,
        normalizeSettings, saveLocal, loadLocal,
      });
    }
