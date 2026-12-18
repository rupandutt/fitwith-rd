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
        nutritionMode: 'consumed',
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

      let activeStorageScope = 'guest';
      const getStorageKey = (scope = activeStorageScope) =>
        `${App.STORAGE_KEY}:${encodeURIComponent(scope || 'guest')}`;
      const resetUserData = () => {
        state.settings = structuredClone(App.DEFAULT_SETTINGS);
        state.dailyLogs = {};
        state.weights = {};
        state.templates = structuredClone(App.DEFAULT_TEMPLATES);
        state.favorites = structuredClone(App.DEFAULT_FAVORITES);
      };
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
        const validSex = ['female', 'male'].includes(saved.sex) ? saved.sex : null;
        const activityAliases = { very: 'very_active', extra: 'extra_active' };
        const activityLevel = activityAliases[saved.activityLevel] || saved.activityLevel;
        const validActivity = Object.prototype.hasOwnProperty.call(App.ACTIVITY_LEVELS, activityLevel)
          ? activityLevel
          : App.DEFAULT_SETTINGS.activityLevel;
        const validGoal = Object.prototype.hasOwnProperty.call(App.CALORIE_GOALS, saved.calorieGoal)
          ? saved.calorieGoal
          : null;
        const validMacroPreset = Object.prototype.hasOwnProperty.call(App.MACRO_PRESETS, saved.macroPreset)
          ? saved.macroPreset
          : App.DEFAULT_SETTINGS.macroPreset;
        const settings = {
          ...App.DEFAULT_SETTINGS,
          ...saved,
          sex: validSex,
          activityLevel: validActivity,
          calorieGoal: validGoal,
          macroPreset: validMacroPreset,
          targetWeightManual: typeof saved.targetWeightManual === 'boolean' ? saved.targetWeightManual : hasSavedTarget,
          dailyCaloriesManual: typeof saved.dailyCaloriesManual === 'boolean' ? saved.dailyCaloriesManual : hasSavedCalories,
          lowCalorieRiskAccepted: saved.lowCalorieRiskAccepted === true,
          lowCalorieRiskAcceptedCalories: saved.lowCalorieRiskAccepted === true &&
            saved.lowCalorieRiskAcceptedCalories !== null && saved.lowCalorieRiskAcceptedCalories !== undefined &&
            Number.isFinite(Number(saved.lowCalorieRiskAcceptedCalories))
            ? Number(saved.lowCalorieRiskAcceptedCalories)
            : null,
          lowCalorieRiskAcceptedSex: saved.lowCalorieRiskAccepted === true &&
            ['male', 'female'].includes(saved.lowCalorieRiskAcceptedSex)
            ? saved.lowCalorieRiskAcceptedSex
            : null,
          modules: { ...App.DEFAULT_SETTINGS.modules, ...(saved.modules || {}) },
          manualMacros: { ...App.DEFAULT_SETTINGS.manualMacros, ...(saved.manualMacros || {}) },
          calorieCyclingEnabled: saved.calorieCyclingEnabled === true,
          calorieCycleHighDays: Array.isArray(saved.calorieCycleHighDays) && saved.calorieCycleHighDays.length === 7
            ? saved.calorieCycleHighDays.map((day) => day === true)
            : [...App.DEFAULT_SETTINGS.calorieCycleHighDays],
        };
        settings.profileCompleted = saved.profileCompleted === true && isCalorieProfileComplete(settings);
        return settings;
      };

      const isCalorieProfileComplete = (s = state.settings) =>
        Number.isInteger(Number(s.age)) && Number(s.age) >= 15 && Number(s.age) <= 80 &&
        ['male', 'female'].includes(s.sex) &&
        Number.isFinite(Number(s.heightCm)) && Number(s.heightCm) > 0 &&
        Number.isFinite(Number(s.startWeight)) && Number(s.startWeight) > 0 &&
        Object.prototype.hasOwnProperty.call(App.ACTIVITY_LEVELS, s.activityLevel) &&
        Number.isInteger(Number(s.weighInDay)) && Number(s.weighInDay) >= 0 && Number(s.weighInDay) <= 6 &&
        Object.prototype.hasOwnProperty.call(App.CALORIE_GOALS, s.calorieGoal) &&
        Object.prototype.hasOwnProperty.call(App.MACRO_PRESETS, s.macroPreset);

      const calcBMI = (weightKg = getLatestWeight(), heightCm = state.settings.heightCm) => {
        const weight = Number(weightKg), height = Number(heightCm);
        if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(height) || height < 50 || height > 250) return null;
        return weight / ((height / 100) ** 2);
      };

      const calcSuggestedTargetWeight = (s = state.settings, goalId = s.calorieGoal) => {
        const currentWeight = Number(s.startWeight);
        if (!Number.isFinite(currentWeight) || currentWeight <= 0) return null;
        if (goalId === 'maintain') return Math.round(currentWeight * 10) / 10;
        if (App.CALORIE_GOALS[goalId]?.phase === 'CUT') return Math.round(currentWeight * 0.9 * 10) / 10;
        if (App.CALORIE_GOALS[goalId]?.phase === 'BULK') return Math.round(currentWeight * 1.07 * 10) / 10;
        return null;
      };

      const estimateMaintenanceCalories = (s = state.settings) => {
        const weight = Number(s.startWeight), height = Number(s.heightCm), age = Number(s.age);
        const activity = App.ACTIVITY_LEVELS[s.activityLevel];
        if (!Number.isFinite(weight) || weight <= 0 ||
            !Number.isFinite(height) || height <= 0 ||
            !Number.isInteger(age) || age < 15 || age > 80 ||
            !['male', 'female'].includes(s.sex) || !activity) return null;
        const sexAdjustment = s.sex === 'male' ? 5 : -161;
        const bmr = (10 * weight) + (6.25 * height) - (5 * age) + sexAdjustment;
        return Math.round(bmr * activity.multiplier);
      };

      const calculateGoalCalories = (s = state.settings, goalId = s.calorieGoal) => {
        const maintenance = estimateMaintenanceCalories(s);
        const goal = App.CALORIE_GOALS[goalId];
        if (maintenance === null || !goal) return null;
        return Math.max(1, maintenance + goal.adjustment);
      };

      const getCalorieCycleAdjustment = (s = state.settings, dateKey = state.selectedDate) => {
        if (s.calorieCyclingEnabled !== true || !Array.isArray(s.calorieCycleHighDays) || s.calorieCycleHighDays.length !== 7) return 0;
        const highDays = s.calorieCycleHighDays.filter(Boolean).length;
        if (highDays === 0 || highDays === 7) return 0;
        const dayIndex = parseDateKey(dateKey).getDay();
        if (s.calorieCycleHighDays[dayIndex]) return 150;
        const lowDayIndex = s.calorieCycleHighDays.slice(0, dayIndex).filter((day) => !day).length;
        const lowDays = 7 - highDays;
        const totalHighAdjustment = 150 * highDays;
        const baseLowAdjustment = Math.floor(totalHighAdjustment / lowDays);
        const remainder = totalHighAdjustment % lowDays;
        return -baseLowAdjustment - (lowDayIndex < remainder ? 1 : 0);
      };

      const calcAutoTargets = (s = state.settings, dateKey = state.selectedDate) => {
        const start = Number(s.startWeight) || 80;
        const suggestedTarget = s.targetWeightManual === false ? calcSuggestedTargetWeight(s) : null;
        const target = Number(s.calorieGoal === 'maintain' ? start : suggestedTarget ?? s.targetWeight) || start;
        const estimatedCalories = s.dailyCaloriesManual === false ? calculateGoalCalories(s) : null;
        const baseCalories = Math.max(1, Math.round(Number(estimatedCalories ?? s.dailyCalories) || 2100));
        const calories = Math.max(1, Math.round(baseCalories + getCalorieCycleAdjustment(s, dateKey)));
        const goal = App.CALORIE_GOALS[s.calorieGoal];
        let phase = goal?.phase || 'MAINTENANCE';
        if (!goal) {
          if (target < start - 0.5) phase = 'CUT';
          else if (target > start + 0.5) phase = 'BULK';
        }
        const preset = App.MACRO_PRESETS[s.macroPreset] || App.MACRO_PRESETS.balanced;
        const protein = Math.round((calories * (preset.proteinPct / 100)) / 4);
        const carbs = Math.round((calories * (preset.carbsPct / 100)) / 4);
        const fat = Math.round((calories * (preset.fatPct / 100)) / 9);
        const fiber = Math.round((calories / 1000) * 14);
        const manualMacros = s.manualMacros || {};
        const cycleRatio = calories / baseCalories;
        const useManual = (key, fallback) => {
          const value = Number(manualMacros[key]);
          return manualMacros[key] !== null && manualMacros[key] !== undefined && Number.isFinite(value) && value >= 0
            ? Math.round(value * cycleRatio)
            : fallback;
        };
        return {
          calories, protein: useManual('protein', protein), carbs: useManual('carbs', carbs),
          fat: useManual('fat', fat), fiber, phase, targetWeight: target,
        };
      };

      const getExerciseTimerSeconds = (exercise, now = Date.now()) => {
        const saved = Math.max(0, Math.floor(toNum(exercise?.timerSeconds, 0)));
        const startedAt = Number(exercise?.timerStartedAt);
        return saved + (Number.isFinite(startedAt) && startedAt > 0 ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0);
      };

      const getActiveWorkoutTimer = (now = Date.now()) => {
        let active = null;
        Object.entries(state.dailyLogs).forEach(([dateKey, log]) => {
          (log.gym?.exercises || []).forEach((exercise) => {
            const startedAt = Number(exercise.timerStartedAt);
            if (Number.isFinite(startedAt) && startedAt > 0 && (!active || startedAt > Number(active.exercise.timerStartedAt))) {
              active = { dateKey, exercise, elapsedSeconds: getExerciseTimerSeconds(exercise, now) };
            }
          });
        });
        return active;
      };

      const getWorkoutTimerSummary = (now = Date.now()) => {
        const active = getActiveWorkoutTimer(now);
        if (active) return { ...active, running: true };
        let latest = null;
        Object.entries(state.dailyLogs).forEach(([dateKey, log]) => {
          (log.gym?.exercises || []).forEach((exercise) => {
            if (getExerciseTimerSeconds(exercise, now) <= 0 && exercise.timerComplete !== true) return;
            const updatedAt = Number(exercise.timerUpdatedAt) || 0;
            if (!latest || updatedAt > latest.updatedAt) {
              latest = { dateKey, exercise, elapsedSeconds: getExerciseTimerSeconds(exercise, now), updatedAt, running: false };
            }
          });
        });
        return latest;
      };

      const saveTimerDates = async (dateKeys) => {
        for (const dateKey of new Set(dateKeys)) {
          const log = state.dailyLogs[dateKey];
          if (log) await App.persistDoc('dailyLogs', dateKey, log);
        }
      };

      const startExerciseTimer = async (dateKey, exerciseId) => {
        const targetLog = getDayLog(dateKey);
        const target = targetLog.gym.exercises.find((exercise) => exercise.id === exerciseId);
        if (!target) throw new Error('Exercise no longer exists. Refresh the workout and try again.');
        const now = Date.now();
        const changedDates = [];
        Object.entries(state.dailyLogs).forEach(([key, log]) => {
          (log.gym?.exercises || []).forEach((exercise) => {
            const startedAt = Number(exercise.timerStartedAt);
            if (Number.isFinite(startedAt) && startedAt > 0 && !(key === dateKey && exercise.id === exerciseId)) {
              exercise.timerSeconds = getExerciseTimerSeconds(exercise, now);
              exercise.timerStartedAt = null;
              exercise.timerUpdatedAt = now;
              changedDates.push(key);
            }
          });
        });
        if (Number.isFinite(Number(target.timerStartedAt)) && Number(target.timerStartedAt) > 0) {
          target.timerSeconds = getExerciseTimerSeconds(target, now);
        } else if (target.timerComplete === true) {
          target.timerSeconds = 0;
          target.timerComplete = false;
        }
        target.timerStartedAt = now;
        target.timerUpdatedAt = now;
        changedDates.push(dateKey);
        await saveTimerDates(changedDates);
      };

      const pauseExerciseTimer = async (dateKey, exerciseId, complete = false) => {
        const log = state.dailyLogs[dateKey];
        const exercise = log?.gym?.exercises?.find((item) => item.id === exerciseId);
        if (!exercise) return false;
        if (Number.isFinite(Number(exercise.timerStartedAt)) && Number(exercise.timerStartedAt) > 0) {
          exercise.timerSeconds = getExerciseTimerSeconds(exercise);
          exercise.timerStartedAt = null;
        }
        if (complete) exercise.timerComplete = true;
        exercise.timerUpdatedAt = Date.now();
        await saveTimerDates([dateKey]);
        return true;
      };

      const resetExerciseTimer = async (dateKey, exerciseId) => {
        const log = state.dailyLogs[dateKey];
        const exercise = log?.gym?.exercises?.find((item) => item.id === exerciseId);
        if (!exercise) return false;
        exercise.timerSeconds = 0;
        exercise.timerStartedAt = null;
        exercise.timerComplete = false;
        exercise.timerUpdatedAt = Date.now();
        await saveTimerDates([dateKey]);
        return true;
      };

      const saveLocal = () => {
        try {
          localStorage.setItem(getStorageKey(), JSON.stringify({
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
      const clearLocal = (scope = activeStorageScope) => {
        localStorage.removeItem(getStorageKey(scope));
      };
      const loadLocal = (scope = 'guest', options = {}) => {
        activeStorageScope = scope || 'guest';
        resetUserData();
        try {
          let raw = localStorage.getItem(getStorageKey());
          let legacyCache = false;
          if (!raw && options.migrateLegacy === true) {
            raw = localStorage.getItem(App.STORAGE_KEY);
            legacyCache = Boolean(raw);
          }
          if (!raw) return;
          const p = JSON.parse(raw);
          if (p.settings) state.settings = normalizeSettings(p.settings);
          if (p.dailyLogs) state.dailyLogs = p.dailyLogs;
          if (p.weights) state.weights = p.weights;
          if (Array.isArray(p.templates) && p.templates.length) state.templates = p.templates;
          if (Array.isArray(p.favorites)) state.favorites = p.favorites;
          if (legacyCache) {
            localStorage.setItem(getStorageKey(), raw);
            localStorage.removeItem(App.STORAGE_KEY);
          }
        } catch (error) {
          console.error('Could not load local app data', error);
        }
      };

      Object.assign(App, {
        formatDateKey, parseDateKey, shiftDateKey, uid, esc, toNum, state, charts, runtime,
        destroyCharts, isDark, applyTheme, syncDateInput, showToast, openModal, closeModal,
        getDayLog, getLatestWeight, calcBMI, calcAutoTargets, calcSuggestedTargetWeight,
        getCalorieCycleAdjustment, getExerciseTimerSeconds, getActiveWorkoutTimer, getWorkoutTimerSummary,
        startExerciseTimer, pauseExerciseTimer, resetExerciseTimer,
        estimateMaintenanceCalories, calculateGoalCalories, isCalorieProfileComplete,
        normalizeSettings, saveLocal, clearLocal, loadLocal, resetUserData,
      });
    }
