// FitWith_RD — Gym Logger (Latest Exercise on Top, Templates Append to Bottom, Live Accurate Burn)
export function registerGym(App) {
  const formatTimer = (seconds) => {
    const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const remainder = safeSeconds % 60;
    return hours
      ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  };

  const persistDay = (dk, day) => {
    App.saveLocal();
    if (typeof App.persistDoc === 'function') App.persistDoc('dailyLogs', dk, day);
  };

  const syncSessionDuration = (day) => {
    const sum = (day.gym.exercises || []).reduce((acc, ex) => acc + Math.max(0, App.toNum(ex.duration, 0)), 0);
    day.gym.duration = Math.round(sum);
  };

  const recalcBurnIfAuto = (ex) => {
    if (ex.burnSource !== 'MANUAL') {
      Object.assign(ex, App.calcExerciseBurnMET(ex));
    }
  };

  const getLoadStats = (ex) => {
    const mode = App.getExerciseLoadMode(ex);
    const sets = ex.sets || [];
    const reps = sets.reduce((sum, set) => sum + Math.max(0, App.toNum(set.reps, 0)), 0);
    const holdSeconds = sets.reduce((sum, set) => sum + Math.max(0, App.toNum(set.holdSeconds, 0)), 0);
    const externalVolume = mode === 'assisted' || mode === 'timed-hold'
      ? 0
      : sets.reduce((sum, set) => sum + Math.max(0, App.toNum(set.weight, 0)) * Math.max(0, App.toNum(set.reps, 0)), 0);
    return { mode, reps, holdSeconds, externalVolume };
  };

  const loadSummary = (ex) => {
    if (ex.durationOnly) return 'Duration-only activity';
    const stats = getLoadStats(ex);
    const weights = (ex.sets || []).map((set) => Math.max(0, App.toNum(set.weight, 0)));
    const loadValues = weights.some(Boolean) ? ` · ${weights.map((weight) => `${weight}kg`).join('/')}` : '';
    const bwPct = Math.round(App.toNum(ex.bodyweightFactor, App.defaultBodyweightFactor(ex.name, stats.mode)) * 100);
    if (stats.mode === 'timed-hold') return `${(ex.sets || []).length} sets · ${stats.holdSeconds ? `BW hold ${stats.holdSeconds}s` : 'hold time not entered'} · BW ${bwPct}%${loadValues}`;
    if (stats.mode === 'bodyweight') return `${(ex.sets || []).length} sets · BW ${bwPct}% × ${stats.reps} reps${stats.externalVolume ? ` · ${Math.round(stats.externalVolume)} kg·reps added` : ''}`;
    if (stats.mode === 'assisted') return `${(ex.sets || []).length} sets · BW ${bwPct}% × ${stats.reps} reps · assist ${weights.map((weight) => `${weight}kg`).join('/')}`;
    return `${(ex.sets || []).length} sets · ${Math.round(stats.externalVolume)} kg external volume`;
  };

  const loadModeLabel = (mode) => ({
    external: 'External load',
    bodyweight: 'Bodyweight + added load',
    assisted: 'Assisted bodyweight',
    'timed-hold': 'Timed bodyweight hold',
  }[mode] || 'External load');

  const getExerciseHistory = (name, beforeDateKey) => {
    const target = String(name || '').trim().toLowerCase();
    if (!target) return { bestWeight: 0, bestReps: 0, bestHoldSeconds: 0, lastSession: null };
    let bestWeight = 0, bestReps = 0, bestHoldSeconds = 0;
    let lastSession = null;
    const keys = Object.keys(App.state.dailyLogs || {}).filter((k) => k < beforeDateKey).sort();
    for (const k of keys) {
      const exs = App.state.dailyLogs[k]?.gym?.exercises || [];
      for (const ex of exs) {
        if (String(ex.name || '').trim().toLowerCase() === target) {
          const mode = App.getExerciseLoadMode(ex);
          const maxW = Math.max(0, ...(ex.sets || []).map((s) => Number(s.weight) || 0));
          if (maxW > bestWeight) bestWeight = maxW;
          if (mode === 'bodyweight' || mode === 'assisted') {
            bestReps = Math.max(bestReps, ...(ex.sets || []).map((s) => Number(s.reps) || 0));
          }
          if (mode === 'timed-hold') {
            bestHoldSeconds = Math.max(bestHoldSeconds, ...(ex.sets || []).map((s) => Number(s.holdSeconds) || 0));
          }
          lastSession = { date: k, name: ex.name, loadMode: mode, sets: ex.sets || [] };
        }
      }
    }
    return { bestWeight, bestReps, bestHoldSeconds, lastSession };
  };

  const renderGym = (main) => {
    const { state, esc, showToast } = App;
    const dk = state.selectedDate;
    const day = App.getDayLog(dk);
    day.gym.exercises = (day.gym.exercises || []).map((ex) => App.ensureExerciseDefaults(ex));

    if (!state._expandedExIds) state._expandedExIds = {};
    if (state._logMuscleFilter === undefined) state._logMuscleFilter = 'All';
    if (state._logCategoryFilter === undefined) state._logCategoryFilter = 'All';

    const MUSCLES = App.MUSCLE_GROUPS || ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Core', 'Cardio', 'Full Body'];
    const CATS = App.EXERCISE_CATEGORIES || ['Compound Push', 'Compound Pull', 'Lower Body', 'Isolation', 'Core / Stability', 'Cardio / Conditioning'];
    const COLORS = App.MUSCLE_COLORS || {};

    let totalSets = 0, totalVol = 0, totalDur = 0, totalBurn = 0, totalBwReps = 0, totalHoldSeconds = 0;
    const muscleMap = {};
    day.gym.exercises.forEach((ex) => {
      const sets = ex.sets || [];
      const stats = getLoadStats(ex);
      const exVol = stats.externalVolume;
      const exDur = Math.max(0, App.toNum(ex.duration, 0));
      const exBurn = Math.max(0, Math.round(App.toNum(ex.caloriesBurned, 0)));
      totalSets += sets.length;
      totalVol += exVol;
      if (stats.mode === 'bodyweight' || stats.mode === 'assisted') totalBwReps += stats.reps;
      totalHoldSeconds += stats.holdSeconds;
      totalDur += exDur;
      totalBurn += exBurn;

      const mg = ex.muscleGroup || 'Full Body';
      if (!muscleMap[mg]) muscleMap[mg] = { exercises: 0, sets: 0, volume: 0, bwReps: 0, holdSeconds: 0, duration: 0, burn: 0 };
      muscleMap[mg].exercises++;
      muscleMap[mg].sets += sets.length;
      muscleMap[mg].volume += exVol;
      if (stats.mode === 'bodyweight' || stats.mode === 'assisted') muscleMap[mg].bwReps += stats.reps;
      muscleMap[mg].holdSeconds += stats.holdSeconds;
      muscleMap[mg].duration += exDur;
      muscleMap[mg].burn += exBurn;
    });

    const last7Keys = Array.from({ length: 7 }, (_, i) => App.shiftDateKey(dk, -i));
    const last7Rows = [];
    last7Keys.forEach((k) => {
      const dLog = App.state.dailyLogs?.[k];
      if (!dLog?.gym?.exercises?.length) return;
      dLog.gym.exercises.forEach((ex) => {
        const sets = ex.sets || [];
        const stats = getLoadStats(ex);
        last7Rows.push({
          date: k,
          status: dLog.gym.status || 'completed',
          name: ex.name,
          muscleGroup: ex.muscleGroup || 'Full Body',
          category: ex.category || 'Isolation',
          setsCount: sets.length,
          work: ex.durationOnly ? 'Duration-only' : stats.mode === 'timed-hold' ? (stats.holdSeconds ? `${stats.holdSeconds}s hold` : 'hold time not entered') : `${stats.reps} reps`,
          load: ex.durationOnly ? 'Duration-based' : loadModeLabel(stats.mode),
          volume: Math.round(stats.externalVolume),
          duration: Math.round(App.toNum(ex.duration, 0)),
          burn: Math.round(App.toNum(ex.caloriesBurned, 0)),
        });
      });
    });

    const filtered7Rows = last7Rows.filter((r) =>
      (state._logMuscleFilter === 'All' || r.muscleGroup === state._logMuscleFilter) &&
      (state._logCategoryFilter === 'All' || r.category === state._logCategoryFilter)
    );
    const sessionDuration = Math.round(App.toNum(day.gym.duration, totalDur) || totalDur);

    const statusBtnCls = (st) =>
      day.gym.status === st
        ? 'bg-brand text-white border-brand'
        : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800';

    main.innerHTML = `
      <div class="space-y-5">
        <div class="soft-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="text-[11px] font-semibold uppercase tracking-wider text-muted">Workout Session · ${esc(dk)}</div>
              <div class="flex flex-wrap items-center gap-4 mt-1 text-sm">
                <span><strong id="gym-kpi-sets">${totalSets}</strong> <span class="text-muted text-xs">sets</span></span>
                <span><strong id="gym-kpi-vol">${Math.round(totalVol).toLocaleString()}</strong> <span class="text-muted text-xs">external kg·reps</span></span>
                <span id="gym-kpi-bw-reps-wrap" class="${totalBwReps ? '' : 'hidden'}"><strong id="gym-kpi-bw-reps">${totalBwReps}</strong> <span class="text-muted text-xs">BW reps</span></span>
                <span id="gym-kpi-hold-wrap" class="${totalHoldSeconds ? '' : 'hidden'}"><strong id="gym-kpi-hold">${totalHoldSeconds}</strong> <span class="text-muted text-xs">hold sec</span></span>
                <label class="inline-flex items-center gap-1"><input id="gym-kpi-dur" type="number" min="0" value="${sessionDuration}" aria-label="Session duration in minutes" class="w-14 rounded-lg px-1.5 py-1 text-center text-sm font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /><span class="text-muted text-xs">min</span></label>
                <span class="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-bold">
                  🔥 <span id="gym-kpi-burn">${totalBurn}</span> kcal burn
                </span>
              </div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" data-gym-status="completed" class="px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${statusBtnCls('completed')}">Completed</button>
              <button type="button" data-gym-status="rest" class="px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${statusBtnCls('rest')}">Rest Day</button>
              <button type="button" data-gym-status="skipped" class="px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${statusBtnCls('skipped')}">Skipped</button>
              <button type="button" data-gym-status="unlogged" class="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-muted hover:text-rose-500 transition">Reset</button>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-muted">Saved Templates (Appends Below Existing Exercises)</span>
              <div class="flex flex-wrap gap-2">
                <button id="btn-save-template" type="button" class="text-xs font-semibold text-brand hover:underline">+ Save Current as Template</button>
                <button id="btn-ai-all-burn" type="button" class="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500 hover:text-white text-xs font-semibold transition">✨ Auto-Calc All Burn [AI]</button>
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              ${(state.templates || []).map((t) => `
                <div class="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <button type="button" data-load-tpl="${esc(t.id)}" class="px-3 py-1.5 hover:bg-brand hover:text-white text-xs font-semibold transition">
                    + ${esc(t.name)} <span class="opacity-70">(${t.exercises?.length || 0})</span>
                  </button>
                  <button type="button" data-delete-tpl="${esc(t.id)}" title="Delete template" aria-label="Delete ${esc(t.name)}" class="px-2 py-1.5 border-l border-slate-200 dark:border-slate-700 text-muted hover:text-rose-500 transition">×</button>
                </div>
              `).join('')}
            </div>
          </div>

          ${Object.keys(muscleMap).length ? `
            <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              ${Object.entries(muscleMap).map(([mg, st]) => `
                <div class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[11px] flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full" style="background:${COLORS[mg] || '#F43F5E'}"></span>
                  <strong>${esc(mg)}</strong>
                  <span class="text-muted">${st.sets}s · ${Math.round(st.volume)} kg·reps ext${st.bwReps ? ` · ${st.bwReps} BW reps` : ''}${st.holdSeconds ? ` · ${st.holdSeconds}s hold` : ''} · ${Math.round(st.burn)} kcal</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="soft-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="font-display font-bold text-sm">Add Exercise <span class="text-[11px] font-normal text-muted">(appears at top)</span></h3>
            <div class="flex gap-2">
              <button id="btn-expand-all" type="button" class="text-[11px] font-semibold text-muted hover:text-brand">Expand All</button>
              <span class="text-muted text-[11px]">·</span>
              <button id="btn-collapse-all" type="button" class="text-[11px] font-semibold text-muted hover:text-brand">Collapse All</button>
            </div>
          </div>
          <div id="new-exercise-grid" class="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
            <div id="new-ex-name-field" class="col-span-2 sm:col-span-4 flex min-w-0 flex-col gap-1">
              <label for="new-ex-name" class="text-[10px] font-semibold text-muted">Exercise</label>
              <input id="new-ex-name" type="text" placeholder="e.g., Incline Chest Press, Warmup" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div id="new-ex-sets-field" class="min-w-0 flex flex-col gap-1 sm:col-span-1">
              <label for="new-ex-sets" class="text-[10px] font-semibold text-muted">Sets</label>
              <input id="new-ex-sets" type="number" min="1" max="15" value="3" title="Sets" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div id="new-ex-reps-field" class="min-w-0 flex flex-col gap-1 sm:col-span-1">
              <label id="new-ex-reps-label" for="new-ex-reps" class="text-[10px] font-semibold text-muted">Reps</label>
              <input id="new-ex-reps" type="number" min="1" value="10" title="Reps" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div id="new-ex-weight-field" class="min-w-0 flex flex-col gap-1 sm:col-span-1">
              <label id="new-ex-wt-label" for="new-ex-wt" class="text-[10px] font-semibold text-muted">Weight (kg)</label>
              <input id="new-ex-wt" type="number" min="0" step="0.5" value="0" title="Weight (kg)" class="w-full rounded-xl px-2 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div id="new-ex-duration-field" class="min-w-0 flex flex-col gap-1 sm:col-span-1">
              <label for="new-ex-duration" class="text-[10px] font-semibold text-muted">Duration (min)</label>
              <input id="new-ex-duration" type="number" min="1" max="180" value="9" title="Duration (min)" class="w-full rounded-xl px-2 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <label id="new-ex-load-mode-field" for="new-ex-load-mode" class="col-span-2 sm:col-span-3 min-w-0 flex flex-col gap-1">
              <span class="text-[10px] font-semibold text-muted">Load type</span>
              <select id="new-ex-load-mode" class="w-full rounded-xl px-2 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <option value="auto" selected>Auto-detect</option>
                <option value="external">External</option>
                <option value="bodyweight">Bodyweight + load</option>
                <option value="assisted">Assisted bodyweight</option>
                <option value="timed-hold">Timed hold</option>
              </select>
            </label>
            <div id="new-ex-add-field" class="sm:col-span-1">
              <button id="btn-add-exercise" type="button" class="w-full h-10 rounded-xl bg-brand px-3 text-xs font-semibold text-white shadow-sm transition hover:opacity-95">+ Add</button>
            </div>
          </div>
          <p id="new-ex-hint" class="text-[10px] text-muted">Auto-detect recognizes common bodyweight moves. You can change the load type and estimated bodyweight contribution in exercise details.</p>
          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <div>
              <p class="text-xs font-semibold">Add multiple exercises from Excel</p>
              <p class="text-[10px] text-muted">Use one row per set for regular exercises. Warmup/stretching rows need only Exercise and Duration (min); repeated warmup names have their durations combined.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button id="btn-download-exercise-template" type="button" aria-label="Download sample exercise workbook" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition">Sample .xlsx</button>
              <label class="relative overflow-hidden cursor-pointer px-3 py-1.5 rounded-xl bg-brand text-white text-xs font-semibold hover:opacity-95 transition">
                Import Exercises (.xlsx)
                <input id="gym-excel-import" type="file" accept=".xlsx,.xls,.csv" aria-label="Import exercises from Excel" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;" />
              </label>
            </div>
          </div>
        </div>

        <div class="space-y-3" id="gym-exercise-list">
          ${day.gym.exercises.length ? day.gym.exercises.map((ex, idx) => {
            const expanded = Boolean(state._expandedExIds[ex.id]);
            const sets = ex.sets || [];
            const durationOnly = Boolean(ex.durationOnly);
            const stats = getLoadStats(ex);
            const maxW = Math.max(0, ...sets.map((s) => Number(s.weight) || 0));
            const maxReps = Math.max(0, ...sets.map((s) => Number(s.reps) || 0));
            const maxHold = Math.max(0, ...sets.map((s) => Number(s.holdSeconds) || 0));
            const hist = getExerciseHistory(ex.name, dk);
            const isPR = stats.mode === 'timed-hold'
              ? maxHold > hist.bestHoldSeconds && hist.bestHoldSeconds > 0
              : stats.mode === 'assisted'
                ? maxReps > hist.bestReps && hist.bestReps > 0
                : stats.mode === 'bodyweight'
                  ? (maxReps > hist.bestReps && hist.bestReps > 0) || (maxW > hist.bestWeight && hist.bestWeight > 0)
                : maxW > hist.bestWeight && hist.bestWeight > 0;
            const previousSet = hist.lastSession?.sets?.[0];
            const previousMode = hist.lastSession ? App.getExerciseLoadMode(hist.lastSession) : 'external';
            const timerSeconds = App.getExerciseTimerSeconds(ex);
            const timerRunning = Number.isFinite(Number(ex.timerStartedAt)) && Number(ex.timerStartedAt) > 0;
            const lastHint = previousSet
              ? `Last (${hist.lastSession.date.slice(5)}): ${hist.lastSession.sets.length}×${previousMode === 'timed-hold' ? (previousSet.holdSeconds ? `${previousSet.holdSeconds}s hold` : 'hold time not entered') : previousMode === 'bodyweight' ? `${previousSet.reps} reps · BW` : previousMode === 'assisted' ? `${previousSet.reps} reps · ${previousSet.weight}kg assist` : `${previousSet.reps} reps @ ${previousSet.weight}kg`}`
              : '';

            return `
              <div class="soft-card overflow-hidden" data-ex-card="${esc(ex.id)}">
                <div class="p-4 flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none" data-toggle-ex="${esc(ex.id)}">
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-xs font-bold text-muted">#${idx + 1}</span>
                      <span class="font-display font-bold text-sm truncate">${esc(ex.name)}</span>
                      <span class="text-[10px] font-bold px-2 py-0.5 rounded-md text-white" style="background:${COLORS[ex.muscleGroup] || '#64748B'}">${esc(ex.muscleGroup || 'Full Body')}</span>
                      <span class="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-muted">${esc(ex.category || 'Isolation')}</span>
                      ${isPR ? `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">[NEW PR]</span>` : ''}
                    </div>
                    <div class="text-xs text-muted mt-1 flex flex-wrap items-center gap-3">
                      <span data-ex-load-summary="${esc(ex.id)}">${esc(loadSummary(ex))}</span>
                      <span>⏱ <span data-ex-dur-label="${esc(ex.id)}">${Math.round(App.toNum(ex.duration, 0))}</span> min</span>
                      <span class="text-amber-600 dark:text-amber-400 font-semibold">🔥 <span data-ex-burn-label="${esc(ex.id)}">${Math.round(App.toNum(ex.caloriesBurned, 0))}</span> kcal <span class="text-[10px] opacity-75">(${esc(ex.burnSource || 'MET')})</span></span>
                      ${lastHint ? `<span class="text-[11px] text-sky-600 dark:text-sky-400">${esc(lastHint)}</span>` : ''}
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <button type="button" data-move-ex="${esc(ex.id)}" data-delta="-1" aria-label="Move ${esc(ex.name)} up" title="Move up" ${idx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded-lg text-xs font-bold text-muted hover:text-brand disabled:opacity-30">↑</button>
                    <button type="button" data-move-ex="${esc(ex.id)}" data-delta="1" aria-label="Move ${esc(ex.name)} down" title="Move down" ${idx === day.gym.exercises.length - 1 ? 'disabled' : ''} class="px-2 py-1 rounded-lg text-xs font-bold text-muted hover:text-brand disabled:opacity-30">↓</button>
                    <button type="button" data-ai-ex-burn="${esc(ex.id)}" class="px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500 hover:text-white text-[11px] font-semibold transition">Calc [AI]</button>
                    <button type="button" data-del-ex="${esc(ex.id)}" class="px-2 py-1 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10">×</button>
                    <span class="text-xs text-muted font-bold px-1">${expanded ? '▲' : '▼'}</span>
                  </div>
                </div>

                <div class="mx-4 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-subtle px-3 py-2.5">
                  <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wide text-muted">Exercise Timer</div>
                    <div class="mt-0.5 font-mono text-lg font-bold text-ink" data-exercise-timer-display="${esc(ex.id)}">${formatTimer(timerSeconds)}</div>
                    <p class="text-[10px] text-muted">Elapsed time is separate from session duration and burn estimates.</p>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" data-timer-toggle="${esc(ex.id)}" class="min-w-24 rounded-lg bg-skyc px-3 py-2 text-xs font-bold text-white">${timerRunning ? 'Pause' : timerSeconds ? 'Resume' : ex.timerComplete ? 'Start again' : 'Start timer'}</button>
                    <button type="button" data-timer-finish="${esc(ex.id)}" ${timerSeconds > 0 && !ex.timerComplete ? '' : 'disabled'} class="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink disabled:opacity-40">Finish</button>
                    <button type="button" data-timer-reset="${esc(ex.id)}" ${timerSeconds > 0 || ex.timerComplete ? '' : 'disabled'} class="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-muted disabled:opacity-40">Reset</button>
                  </div>
                </div>

                ${expanded ? `
                  <div class="px-4 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label class="block text-[10px] font-semibold uppercase text-muted mb-1">Muscle Group</label>
                        <select data-ex-muscle="${esc(ex.id)}" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          ${MUSCLES.map((m) => `<option value="${esc(m)}" ${ex.muscleGroup === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}
                        </select>
                      </div>
                      <div>
                        <label class="block text-[10px] font-semibold uppercase text-muted mb-1">Category</label>
                        <select data-ex-cat="${esc(ex.id)}" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          ${CATS.map((c) => `<option value="${esc(c)}" ${ex.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                        </select>
                      </div>
                      ${!durationOnly ? `<div>
                        <label class="block text-[10px] font-semibold uppercase text-muted mb-1">Load Type</label>
                        <select data-ex-load-mode="${esc(ex.id)}" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          ${['external', 'bodyweight', 'assisted', 'timed-hold'].map((mode) => `<option value="${mode}" ${stats.mode === mode ? 'selected' : ''}>${loadModeLabel(mode)}</option>`).join('')}
                        </select>
                      </div>` : ''}
                      ${stats.mode !== 'external' ? `
                        <div>
                          <label class="block text-[10px] font-semibold uppercase text-muted mb-1">Bodyweight Contribution (%)</label>
                          <input type="number" min="0" max="150" step="5" value="${Math.round(App.toNum(ex.bodyweightFactor, App.defaultBodyweightFactor(ex.name, stats.mode)) * 100)}" data-ex-bw-factor="${esc(ex.id)}" title="Estimated share of bodyweight handled; reduce for bench dips with foot support" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
                        </div>
                      ` : ''}
                      <div>
                        <label class="block text-[10px] font-semibold uppercase text-muted mb-1">Duration (min)</label>
                        <input type="number" min="1" max="180" value="${Math.round(App.toNum(ex.duration, 9))}" data-ex-dur="${esc(ex.id)}" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
                      </div>
                      <div>
                        <label class="block text-[10px] font-semibold uppercase text-muted mb-1">Burn (kcal)</label>
                        <input type="number" min="0" value="${Math.round(App.toNum(ex.caloriesBurned, 0))}" data-ex-burn="${esc(ex.id)}" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
                      </div>
                    </div>

                    ${durationOnly ? `
                      <p class="text-xs text-muted">Duration-based activity; no sets, reps, or load are needed.</p>
                    ` : `<div class="space-y-1.5">
                      <div class="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-muted px-1">
                        <div class="col-span-2">Set</div>
                        <div class="col-span-4">${stats.mode === 'external' ? 'Weight (kg)' : stats.mode === 'assisted' ? 'Assistance (kg)' : 'Added (kg)'}</div>
                        <div class="col-span-3">${stats.mode === 'timed-hold' ? 'Hold (sec)' : 'Reps'}</div>
                        <div class="col-span-2 text-center">Done</div>
                        <div class="col-span-1"></div>
                      </div>
                      ${sets.map((s, si) => `
                        <div class="grid grid-cols-12 gap-2 items-center">
                          <div class="col-span-2 text-xs font-bold text-muted pl-1">#${si + 1}</div>
                          <div class="col-span-4">
                            <input type="number" min="0" step="0.5" inputmode="decimal" value="${s.weight}" data-set-wt="${esc(ex.id)}:${si}" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
                          </div>
                          <div class="col-span-3">
                            ${stats.mode === 'timed-hold'
                              ? `<input type="number" min="0" inputmode="numeric" value="${s.holdSeconds || 0}" data-set-hold="${esc(ex.id)}:${si}" aria-label="Set ${si + 1} hold seconds" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />`
                              : `<input type="number" min="0" inputmode="numeric" value="${s.reps}" data-set-rep="${esc(ex.id)}:${si}" aria-label="Set ${si + 1} reps" class="w-full rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />`}
                          </div>
                          <div class="col-span-2 text-center">
                            <input type="checkbox" ${s.done ? 'checked' : ''} data-set-done="${esc(ex.id)}:${si}" class="w-4 h-4 accent-rose-500 cursor-pointer" />
                          </div>
                          <div class="col-span-1 text-right">
                            <button type="button" data-del-set="${esc(ex.id)}:${si}" class="text-xs text-muted hover:text-rose-500 font-bold">×</button>
                          </div>
                        </div>
                      `).join('')}
                    </div>`}

                    <div class="flex items-center justify-between pt-1">
                      ${durationOnly ? '<span></span>' : `<button type="button" data-add-set="${esc(ex.id)}" class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-brand hover:text-white text-xs font-semibold transition">+ Add Set</button>`}
                      <button type="button" data-recalc-met="${esc(ex.id)}" class="text-[11px] text-muted hover:text-brand underline">Reset to Auto-Formula Burn</button>
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('') : `
            <div class="soft-card p-8 text-center text-xs text-muted">
              No exercises logged for ${esc(dk)}. Add an exercise above or click a saved template to load one.
            </div>
          `}
        </div>

        <div class="soft-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-display font-bold text-sm">Last 7 Days Activity Log</h3>
              <p class="text-xs text-muted">Filter recent sessions by muscle group or export your activity.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button id="btn-export-7d" type="button" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand hover:text-white text-xs font-semibold transition">Export 7D (.xlsx)</button>
              <button id="btn-export-7d-csv" type="button" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand hover:text-white text-xs font-semibold transition">Export 7D (.csv)</button>
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5">
            ${['All', ...MUSCLES].map((m) => `
              <button type="button" data-filter-muscle="${esc(m)}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${state._logMuscleFilter === m ? 'bg-brand text-white' : 'bg-slate-100 dark:bg-slate-800 text-muted hover:text-slate-900 dark:hover:text-white'}">${esc(m)}</button>
            `).join('')}
          </div>
          <label class="inline-flex items-center gap-2 text-xs text-muted">Category
            <select id="gym-category-filter" class="rounded-lg px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <option value="All" ${state._logCategoryFilter === 'All' ? 'selected' : ''}>All Categories</option>
              ${CATS.map((c) => `<option value="${esc(c)}" ${state._logCategoryFilter === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </label>

          ${filtered7Rows.length ? `
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="text-[10px] uppercase text-muted border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th class="py-2 pr-3">Date</th>
                    <th class="py-2 pr-3">Exercise</th>
                    <th class="py-2 pr-3">Muscle</th>
                    <th class="py-2 pr-3">Sets / Work</th>
                    <th class="py-2 pr-3">Load mode</th>
                    <th class="py-2 pr-3">Ext kg·reps</th>
                    <th class="py-2 pr-3">Min</th>
                    <th class="py-2">Burn</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  ${filtered7Rows.map((r) => `
                    <tr>
                      <td class="py-2 pr-3 text-muted whitespace-nowrap">${esc(r.date.slice(5))}</td>
                      <td class="py-2 pr-3 font-semibold">${esc(r.name)}</td>
                      <td class="py-2 pr-3">${esc(r.muscleGroup)}</td>
                      <td class="py-2 pr-3">${r.setsCount} · ${esc(r.work)}</td>
                      <td class="py-2 pr-3">${esc(r.load)}</td>
                      <td class="py-2 pr-3">${r.volume} kg</td>
                      <td class="py-2 pr-3">${r.duration}m</td>
                      <td class="py-2 font-semibold text-amber-600 dark:text-amber-400">${r.burn} kcal</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `<p class="text-xs text-muted py-3 text-center">No matching exercises logged in the past 7 days.</p>`}
        </div>
      </div>
    `;

    const updateLiveTotalsDOM = (changedEx) => {
      let sCnt = 0, vSum = 0, dSum = 0, bSum = 0, bwReps = 0, holdSeconds = 0;
      day.gym.exercises.forEach((ex) => {
        sCnt += (ex.sets || []).length;
        const stats = getLoadStats(ex);
        vSum += stats.externalVolume;
        if (stats.mode === 'bodyweight' || stats.mode === 'assisted') bwReps += stats.reps;
        holdSeconds += stats.holdSeconds;
        dSum += Math.max(0, App.toNum(ex.duration, 0));
        bSum += Math.max(0, Math.round(App.toNum(ex.caloriesBurned, 0)));
      });
      const elSets = document.getElementById('gym-kpi-sets');
      const elVol = document.getElementById('gym-kpi-vol');
      const elBwReps = document.getElementById('gym-kpi-bw-reps');
      const elHold = document.getElementById('gym-kpi-hold');
      const elBwRepsWrap = document.getElementById('gym-kpi-bw-reps-wrap');
      const elHoldWrap = document.getElementById('gym-kpi-hold-wrap');
      const elDur = document.getElementById('gym-kpi-dur');
      const elBurn = document.getElementById('gym-kpi-burn');
      if (elSets) elSets.textContent = sCnt;
      if (elVol) elVol.textContent = Math.round(vSum).toLocaleString();
      if (elBwReps) elBwReps.textContent = bwReps;
      if (elHold) elHold.textContent = holdSeconds;
      if (elBwRepsWrap) elBwRepsWrap.classList.toggle('hidden', bwReps === 0);
      if (elHoldWrap) elHoldWrap.classList.toggle('hidden', holdSeconds === 0);
      if (elDur) elDur.value = Math.round(dSum);
      if (elBurn) elBurn.textContent = bSum;

      if (changedEx) {
        const summary = main.querySelector(`[data-ex-load-summary="${CSS.escape(changedEx.id)}"]`);
        const dLbl = main.querySelector(`[data-ex-dur-label="${CSS.escape(changedEx.id)}"]`);
        const bLbl = main.querySelector(`[data-ex-burn-label="${CSS.escape(changedEx.id)}"]`);
        const bInp = main.querySelector(`[data-ex-burn="${CSS.escape(changedEx.id)}"]`);
        if (summary) summary.textContent = loadSummary(changedEx);
        if (dLbl) dLbl.textContent = Math.round(App.toNum(changedEx.duration, 0));
        if (bLbl) bLbl.textContent = Math.round(App.toNum(changedEx.caloriesBurned, 0));
        if (bInp && document.activeElement !== bInp) bInp.value = Math.round(App.toNum(changedEx.caloriesBurned, 0));
      }
    };

    main.querySelectorAll('[data-gym-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        day.gym.status = btn.dataset.gymStatus;
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-timer-toggle]').forEach((button) => {
      button.addEventListener('click', async () => {
        const exercise = day.gym.exercises.find((item) => item.id === button.dataset.timerToggle);
        if (!exercise) return showToast('Exercise no longer exists. Refresh and try again.', 'err');
        button.disabled = true;
        try {
          if (Number.isFinite(Number(exercise.timerStartedAt)) && Number(exercise.timerStartedAt) > 0) {
            await App.pauseExerciseTimer(dk, exercise.id);
          } else {
            await App.startExerciseTimer(dk, exercise.id);
          }
          App.renderView();
          App.updateWorkoutTimerDock?.();
        } catch (error) {
          showToast(error?.message || 'Could not update the exercise timer. Your workout data is unchanged.', 'err');
          button.disabled = false;
        }
      });
    });

    main.querySelectorAll('[data-timer-finish]').forEach((button) => {
      button.addEventListener('click', async () => {
        const exercise = day.gym.exercises.find((item) => item.id === button.dataset.timerFinish);
        if (!exercise) return showToast('Exercise no longer exists. Refresh the workout and try again.', 'err');
        button.disabled = true;
        try {
          await App.pauseExerciseTimer(dk, exercise.id, true);
          App.renderView();
          App.updateWorkoutTimerDock?.();
          showToast(`Finished ${exercise.name} timer`, 'ok');
        } catch (error) {
          showToast(error?.message || 'Could not finish the timer. Please try again.', 'err');
          button.disabled = false;
        }
      });
    });

    main.querySelectorAll('[data-timer-reset]').forEach((button) => {
      button.addEventListener('click', async () => {
        const exercise = day.gym.exercises.find((item) => item.id === button.dataset.timerReset);
        if (!exercise) return showToast('Exercise no longer exists. Refresh the workout and try again.', 'err');
        button.disabled = true;
        try {
          await App.resetExerciseTimer(dk, exercise.id);
          App.renderView();
          App.updateWorkoutTimerDock?.();
        } catch (error) {
          showToast(error?.message || 'Could not reset the timer. Please try again.', 'err');
          button.disabled = false;
        }
      });
    });

    document.getElementById('gym-kpi-dur')?.addEventListener('input', (e) => {
      day.gym.duration = Math.max(0, Math.round(App.toNum(e.target.value, 0)));
      persistDay(dk, day);
    });

    // Templates APPEND to bottom without deleting manually added exercises
    main.querySelectorAll('[data-load-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = (state.templates || []).find((t) => t.id === btn.dataset.loadTpl);
        if (!tpl || !tpl.exercises?.length) return;
        const appended = tpl.exercises.map((e) => {
          const durationOnly = Boolean(e.durationOnly);
          const ex = App.ensureExerciseDefaults({
            id: App.uid('ex'),
            name: e.name,
            durationOnly,
            muscleGroup: e.muscleGroup || '',
            category: e.category || '',
            loadMode: durationOnly ? 'external' : e.loadMode || App.inferExerciseLoadMode(e.name),
            bodyweightFactor: App.toNum(e.bodyweightFactor, App.defaultBodyweightFactor(e.name, e.loadMode || App.inferExerciseLoadMode(e.name))),
            duration: e.duration || Math.max(4, (e.sets || 3) * 3),
            sets: durationOnly ? [] : Array.from({ length: Math.max(1, Math.round(e.sets || 3)) }, () => ({
              weight: Number(e.weight) || 0,
              reps: (e.loadMode || App.inferExerciseLoadMode(e.name)) === 'timed-hold' ? 0 : Number(e.reps) || 10,
              holdSeconds: (e.loadMode || App.inferExerciseLoadMode(e.name)) === 'timed-hold' ? Math.max(0, App.toNum(e.holdSeconds, 0)) : undefined,
              done: false,
            })),
          });
          Object.assign(ex, App.calcExerciseBurnMET(ex));
          return ex;
        });
        day.gym.exercises.push(...appended);
        if (day.gym.status === 'unlogged') day.gym.status = 'completed';
        syncSessionDuration(day);
        persistDay(dk, day);
        showToast(`Appended ${appended.length} exercises from "${tpl.name}" to bottom`, 'ok');
        App.renderView();
      });
    });

    main.querySelectorAll('[data-delete-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tplId = btn.dataset.deleteTpl;
        const tpl = (state.templates || []).find((t) => t.id === tplId);
        if (!tpl) return;
        App.openModal('Delete Saved Template?', `
          <div class="space-y-4">
            <p class="text-sm text-muted">Delete <strong class="text-ink">${esc(tpl.name)}</strong>? This cannot be undone.</p>
            <div class="flex gap-2">
              <button id="btn-cancel-delete-template" type="button" class="flex-1 py-2.5 rounded-xl border border-line text-xs font-semibold">Cancel</button>
              <button id="btn-confirm-delete-template" type="button" class="flex-1 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold">Delete Template</button>
            </div>
          </div>
        `, () => {
          document.getElementById('btn-cancel-delete-template')?.addEventListener('click', App.closeModal);
          document.getElementById('btn-confirm-delete-template')?.addEventListener('click', () => {
            state.templates = state.templates.filter((t) => t.id !== tplId);
            App.saveLocal();
            if (typeof App.removeDoc === 'function') App.removeDoc('templates', tplId);
            App.closeModal();
            showToast(`Deleted template "${tpl.name}"`, 'ok');
            App.renderView();
          });
        });
      });
    });

    document.getElementById('btn-save-template')?.addEventListener('click', () => {
      if (!day.gym.exercises.length) return showToast('Add at least 1 exercise first', 'err');
      App.openModal('Save Workout Template', `
        <div class="space-y-3">
          <label class="block text-xs font-semibold text-muted">Template Name</label>
          <input id="template-name-input" type="text" maxlength="50" placeholder="e.g., Push Day" class="field-input w-full px-3.5 py-2.5 text-sm" />
          <button id="btn-confirm-save-template" type="button" class="w-full py-2.5 rounded-xl bg-brand text-white text-xs font-semibold">Save Template</button>
        </div>
      `, () => {
        const input = document.getElementById('template-name-input');
        input?.focus();
        document.getElementById('btn-confirm-save-template')?.addEventListener('click', () => {
          const tplName = input?.value.trim();
          if (!tplName) return showToast('Enter a template name', 'err');
          const tpl = {
            id: App.uid('tpl'),
            name: tplName,
            exercises: day.gym.exercises.map((ex) => ({
              name: ex.name,
              durationOnly: Boolean(ex.durationOnly),
              sets: ex.durationOnly ? 0 : ex.sets?.length || 3,
              reps: ex.durationOnly ? 0 : ex.sets?.[0]?.reps || 10,
              weight: ex.sets?.[0]?.weight || 0,
              loadMode: ex.durationOnly ? 'external' : App.getExerciseLoadMode(ex),
              ...(ex.durationOnly ? {} : {
                bodyweightFactor: App.toNum(ex.bodyweightFactor, App.defaultBodyweightFactor(ex.name, App.getExerciseLoadMode(ex))),
              }),
              holdSeconds: ex.sets?.[0]?.holdSeconds || 0,
              duration: ex.duration || 9,
              muscleGroup: ex.muscleGroup || '',
              category: ex.category || '',
            })),
          };
          state.templates.push(tpl);
          App.saveLocal();
          if (typeof App.persistDoc === 'function') App.persistDoc('templates', tpl.id, tpl);
          App.closeModal();
          showToast(`Saved template "${tpl.name}"`, 'ok');
          App.renderView();
        });
      });
    });

    // Manual exercises insert at TOP (unshift)
    const addManualExercise = async () => {
      const name = document.getElementById('new-ex-name')?.value.trim();
      if (!name) return showToast('Enter an exercise name', 'err');
      const durationOnly = App.classifyExerciseLocal(name).isWarmup;
      const durationInput = document.getElementById('new-ex-duration');
      const durationValue = Number(durationInput?.value);
      if (durationOnly && (!Number.isFinite(durationValue) || durationValue < 1 || durationValue > 180)) {
        return showToast('Enter a duration from 1 to 180 minutes', 'err');
      }
      const setsCount = durationOnly ? 0 : Math.max(1, Math.min(15, Math.round(App.toNum(document.getElementById('new-ex-sets')?.value, 3))));
      const repsVal = durationOnly ? 0 : Math.max(1, Math.round(App.toNum(document.getElementById('new-ex-reps')?.value, 10)));
      const wtVal = durationOnly ? 0 : Math.max(0, App.toNum(document.getElementById('new-ex-wt')?.value, 0));
      const duration = Math.max(1, Math.min(180, Math.round(App.toNum(durationInput?.value, 9))));
      const selectedMode = document.getElementById('new-ex-load-mode')?.value || 'auto';
      const loadMode = durationOnly ? 'external' : selectedMode === 'auto' ? App.inferExerciseLoadMode(name) : selectedMode;
      const addButton = document.getElementById('btn-add-exercise');
      if (addButton) addButton.disabled = true;
      try {
        let ex;
        let usedFallback = false;
        if (durationOnly && typeof App.estimateExerciseImportDetailsAI === 'function') {
          const detection = await App.estimateExerciseImportDetailsAI([{
            name,
            durationOnly: true,
            durationMinutes: duration,
            setDetails: [],
          }]);
          if (!Array.isArray(detection?.exercises) || detection.exercises.length !== 1) {
            throw new Error('Could not generate warmup details.');
          }
          usedFallback = detection.usedFallback;
          ex = App.ensureExerciseDefaults({ ...detection.exercises[0], id: App.uid('ex'), durationOnly: true });
        } else {
          ex = App.ensureExerciseDefaults({
            id: App.uid('ex'),
            name,
            durationOnly,
            loadMode,
            bodyweightFactor: loadMode === 'external' ? undefined : App.defaultBodyweightFactor(name, loadMode),
            duration,
            sets: Array.from({ length: setsCount }, () => ({
              weight: wtVal,
              reps: loadMode === 'timed-hold' ? 0 : repsVal,
              holdSeconds: loadMode === 'timed-hold' ? repsVal : undefined,
              done: false,
            })),
          });
          Object.assign(ex, App.calcExerciseBurnMET(ex));
        }

        const targetDay = App.getDayLog(dk);
        targetDay.gym.exercises.unshift(ex);
        state._expandedExIds[ex.id] = true;
        if (targetDay.gym.status === 'unlogged') targetDay.gym.status = 'completed';
        syncSessionDuration(targetDay);
        persistDay(dk, targetDay);
        showToast(
          durationOnly
            ? `Added "${ex.name}" (${ex.duration} min, ~${ex.caloriesBurned} kcal)${usedFallback ? ' using local estimates' : ''}`
            : `Added "${ex.name}" to top (~${ex.caloriesBurned} kcal)`,
          usedFallback ? 'info' : 'ok',
        );
        App.renderView();
      } catch (err) {
        showToast(err?.message || 'Could not add exercise', 'err');
      } finally {
        if (addButton?.isConnected) addButton.disabled = false;
      }
    };

    document.getElementById('btn-add-exercise')?.addEventListener('click', addManualExercise);
    document.getElementById('new-ex-name')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addManualExercise(); }
    });
    const updateNewExerciseLoadLabels = () => {
      const selected = document.getElementById('new-ex-load-mode')?.value || 'auto';
      const name = document.getElementById('new-ex-name')?.value || '';
      const isWarmup = App.classifyExerciseLocal(name).isWarmup;
      const exerciseGrid = document.getElementById('new-exercise-grid');
      exerciseGrid?.classList.toggle('sm:grid-cols-6', isWarmup);
      exerciseGrid?.classList.toggle('sm:grid-cols-12', !isWarmup);
      ['new-ex-sets-field', 'new-ex-reps-field', 'new-ex-weight-field', 'new-ex-load-mode-field'].forEach((id) => {
        document.getElementById(id)?.classList.toggle('hidden', isWarmup);
      });
      const hint = document.getElementById('new-ex-hint');
      if (hint) {
        hint.textContent = isWarmup
          ? 'Warmup/stretching detected — enter only the name and duration; other details and calorie burn are estimated automatically.'
          : 'Auto-detect recognizes common bodyweight moves. You can change the load type and estimated bodyweight contribution in exercise details.';
      }
      const durationInput = document.getElementById('new-ex-duration');
      if (isWarmup && durationInput?.value === '9' && !durationInput.dataset.autoWarmupDuration) {
        durationInput.value = '5';
        durationInput.dataset.autoWarmupDuration = 'true';
      } else if (!isWarmup && durationInput?.dataset.autoWarmupDuration) {
        if (durationInput.value === '5') durationInput.value = '9';
        delete durationInput.dataset.autoWarmupDuration;
      }
      const mode = selected === 'auto' ? App.inferExerciseLoadMode(name) : selected;
      const weightInput = document.getElementById('new-ex-wt');
      const repsInput = document.getElementById('new-ex-reps');
      if (weightInput) {
        const label = mode === 'external' ? 'Weight (kg)' : mode === 'assisted' ? 'Assistance (kg)' : 'Added load (kg)';
        weightInput.title = label;
        weightInput.setAttribute('aria-label', label);
        const labelElement = document.getElementById('new-ex-wt-label');
        if (labelElement) labelElement.textContent = label;
      }
      if (repsInput) {
        const label = mode === 'timed-hold' ? 'Hold (sec)' : 'Reps';
        repsInput.title = mode === 'timed-hold' ? 'Hold seconds per set' : 'Reps per set';
        repsInput.setAttribute('aria-label', label);
        const labelElement = document.getElementById('new-ex-reps-label');
        if (labelElement) labelElement.textContent = label;
        if (mode === 'timed-hold' && Number(repsInput.value) === 10 && !repsInput.dataset.autoHoldDefault) {
          repsInput.value = '30';
          repsInput.dataset.autoHoldDefault = 'true';
        } else if (mode !== 'timed-hold' && repsInput.dataset.autoHoldDefault) {
          if (Number(repsInput.value) === 30) repsInput.value = '10';
          delete repsInput.dataset.autoHoldDefault;
        }
      }
    };
    document.getElementById('new-ex-load-mode')?.addEventListener('change', updateNewExerciseLoadLabels);
    document.getElementById('new-ex-name')?.addEventListener('input', updateNewExerciseLoadLabels);
    document.getElementById('new-ex-duration')?.addEventListener('input', (e) => { delete e.target.dataset.autoWarmupDuration; });
    document.getElementById('new-ex-reps')?.addEventListener('input', (e) => { delete e.target.dataset.autoHoldDefault; });
    updateNewExerciseLoadLabels();

    document.getElementById('btn-expand-all')?.addEventListener('click', () => {
      day.gym.exercises.forEach((ex) => { state._expandedExIds[ex.id] = true; });
      App.renderView();
    });
    document.getElementById('btn-collapse-all')?.addEventListener('click', () => {
      state._expandedExIds = {};
      App.renderView();
    });

    main.querySelectorAll('[data-toggle-ex]').forEach((hdr) => {
      hdr.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const id = hdr.dataset.toggleEx;
        state._expandedExIds[id] = !state._expandedExIds[id];
        App.renderView();
      });
    });

    main.querySelectorAll('[data-del-ex]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.delEx;
        day.gym.exercises = day.gym.exercises.filter((ex) => ex.id !== id);
        delete state._expandedExIds[id];
        syncSessionDuration(day);
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-move-ex]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const index = day.gym.exercises.findIndex((ex) => ex.id === btn.dataset.moveEx);
        const nextIndex = index + Number(btn.dataset.delta);
        if (index < 0 || nextIndex < 0 || nextIndex >= day.gym.exercises.length) return;
        [day.gym.exercises[index], day.gym.exercises[nextIndex]] = [day.gym.exercises[nextIndex], day.gym.exercises[index]];
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-ex-muscle]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const ex = day.gym.exercises.find((x) => x.id === sel.dataset.exMuscle);
        if (!ex) return;
        ex.muscleGroup = sel.value;
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-ex-cat]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const ex = day.gym.exercises.find((x) => x.id === sel.dataset.exCat);
        if (!ex) return;
        ex.category = sel.value;
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-ex-load-mode]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const ex = day.gym.exercises.find((x) => x.id === sel.dataset.exLoadMode);
        if (!ex) return;
        ex.loadMode = sel.value;
        if (ex.loadMode !== 'external') {
          ex.bodyweightFactor = App.toNum(ex.bodyweightFactor, App.defaultBodyweightFactor(ex.name, ex.loadMode));
        }
        if (ex.loadMode === 'timed-hold') {
          ex.sets.forEach((set) => {
            set.holdSeconds = Math.max(1, App.toNum(set.holdSeconds, 30) || 30);
            set.reps = 0;
          });
        } else {
          ex.sets.forEach((set) => {
            if (!set.reps) set.reps = 10;
          });
        }
        recalcBurnIfAuto(ex);
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-ex-bw-factor]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const ex = day.gym.exercises.find((x) => x.id === inp.dataset.exBwFactor);
        if (!ex) return;
        const percentage = Math.max(0, Math.min(150, App.toNum(inp.value, 0)));
        ex.bodyweightFactor = percentage / 100;
        inp.value = percentage;
        recalcBurnIfAuto(ex);
        persistDay(dk, day);
        updateLiveTotalsDOM(ex);
      });
    });

    main.querySelectorAll('[data-ex-dur]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const ex = day.gym.exercises.find((x) => x.id === inp.dataset.exDur);
        if (!ex) return;
        ex.duration = Math.max(1, App.toNum(inp.value, 1));
        recalcBurnIfAuto(ex);
        syncSessionDuration(day);
        persistDay(dk, day);
        updateLiveTotalsDOM(ex);
      });
    });

    main.querySelectorAll('[data-ex-burn]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const ex = day.gym.exercises.find((x) => x.id === inp.dataset.exBurn);
        if (!ex) return;
        ex.caloriesBurned = Math.max(0, Math.round(App.toNum(inp.value, 0)));
        ex.burnSource = 'MANUAL';
        persistDay(dk, day);
        updateLiveTotalsDOM(ex);
      });
    });

    main.querySelectorAll('[data-recalc-met]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = day.gym.exercises.find((x) => x.id === btn.dataset.recalcMet);
        if (!ex) return;
        Object.assign(ex, App.calcExerciseBurnMET(ex));
        persistDay(dk, day);
        showToast(`Recalculated ${ex.name}: ${ex.caloriesBurned} kcal`, 'ok');
        App.renderView();
      });
    });

    main.querySelectorAll('[data-set-wt]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const [exId, si] = inp.dataset.setWt.split(':');
        const ex = day.gym.exercises.find((x) => x.id === exId);
        if (!ex?.sets?.[si]) return;
        ex.sets[si].weight = Math.max(0, App.toNum(inp.value, 0));
        recalcBurnIfAuto(ex);
        persistDay(dk, day);
        updateLiveTotalsDOM(ex);
      });
    });

    main.querySelectorAll('[data-set-rep]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const [exId, si] = inp.dataset.setRep.split(':');
        const ex = day.gym.exercises.find((x) => x.id === exId);
        if (!ex?.sets?.[si]) return;
        ex.sets[si].reps = Math.max(0, Math.round(App.toNum(inp.value, 0)));
        recalcBurnIfAuto(ex);
        persistDay(dk, day);
        updateLiveTotalsDOM(ex);
      });
    });

    main.querySelectorAll('[data-set-hold]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const [exId, si] = inp.dataset.setHold.split(':');
        const ex = day.gym.exercises.find((x) => x.id === exId);
        if (!ex?.sets?.[si]) return;
        ex.sets[si].holdSeconds = Math.max(0, Math.round(App.toNum(inp.value, 0)));
        recalcBurnIfAuto(ex);
        persistDay(dk, day);
        updateLiveTotalsDOM(ex);
      });
    });

    main.querySelectorAll('[data-set-done]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const [exId, si] = chk.dataset.setDone.split(':');
        const ex = day.gym.exercises.find((x) => x.id === exId);
        if (!ex?.sets?.[si]) return;
        ex.sets[si].done = chk.checked;
        persistDay(dk, day);
      });
    });

    main.querySelectorAll('[data-add-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = day.gym.exercises.find((x) => x.id === btn.dataset.addSet);
        if (!ex) return;
        const last = ex.sets[ex.sets.length - 1] || { weight: 0, reps: 10, holdSeconds: 30 };
        ex.sets.push({
          weight: last.weight,
          reps: App.getExerciseLoadMode(ex) === 'timed-hold' ? 0 : last.reps,
          holdSeconds: App.getExerciseLoadMode(ex) === 'timed-hold' ? (last.holdSeconds || 30) : undefined,
          done: false,
        });
        ex.duration = ex.sets.length * 3;
        recalcBurnIfAuto(ex);
        syncSessionDuration(day);
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-del-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [exId, si] = btn.dataset.delSet.split(':');
        const ex = day.gym.exercises.find((x) => x.id === exId);
        if (!ex || ex.sets.length <= 1) return showToast('Keep at least 1 set (or delete exercise)', 'err');
        ex.sets.splice(Number(si), 1);
        ex.duration = ex.sets.length * 3;
        recalcBurnIfAuto(ex);
        syncSessionDuration(day);
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-ai-ex-burn]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const ex = day.gym.exercises.find((x) => x.id === btn.dataset.aiExBurn);
        if (!ex) return;
        btn.disabled = true;
        btn.textContent = '...';
        const res = await App.estimateExerciseBurnAI(ex);
        Object.assign(ex, res);
        persistDay(dk, day);
        showToast(`${ex.name}: ${ex.caloriesBurned} kcal (${ex.burnSource})`, 'ok');
        App.renderView();
      });
    });

    document.getElementById('btn-ai-all-burn')?.addEventListener('click', async (e) => {
      if (!day.gym.exercises.length) return showToast('No exercises to calculate', 'err');
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Calculating...';
      for (const ex of day.gym.exercises) {
        const res = await App.estimateExerciseBurnAI(ex);
        Object.assign(ex, res);
      }
      persistDay(dk, day);
      showToast('Updated burn for all exercises', 'ok');
      App.renderView();
    });

    main.querySelectorAll('[data-filter-muscle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state._logMuscleFilter = btn.dataset.filterMuscle;
        App.renderView();
      });
    });
    document.getElementById('gym-category-filter')?.addEventListener('change', (e) => {
      state._logCategoryFilter = e.target.value;
      App.renderView();
    });

    document.getElementById('btn-export-7d')?.addEventListener('click', () => {
      if (typeof App.exportLast7Days === 'function') return App.exportLast7Days('xlsx');
      if (typeof XLSX === 'undefined') return showToast('Excel library unavailable offline', 'err');
      const ws = XLSX.utils.json_to_sheet(filtered7Rows.length ? filtered7Rows : [{ Note: 'No sessions in last 7 days' }]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Last7Days');
      XLSX.writeFile(wb, `FitWith_RD_7Day_Workouts_${dk}.xlsx`);
    });
    document.getElementById('btn-export-7d-csv')?.addEventListener('click', () => App.exportLast7Days('csv'));

    document.getElementById('btn-download-exercise-template')?.addEventListener('click', () => {
      if (typeof App.downloadExerciseImportTemplate === 'function') return App.downloadExerciseImportTemplate();
      showToast('Excel template generator is unavailable', 'err');
    });

    document.getElementById('gym-excel-import')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        if (typeof XLSX === 'undefined') throw new Error('Excel library unavailable offline');
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf);
        const sheetName = wb.SheetNames.find((name) => name.toLowerCase() === 'exercises') || wb.SheetNames[0];
        if (!sheetName || !wb.Sheets[sheetName]) throw new Error('Workbook has no exercise sheet');
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
        const headers = Object.keys(rows[0] || {});
        const normalizeHeader = (value) => String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const readValue = (row, keys) => keys.map((key) => row[key]).find((value) => value !== undefined && value !== null && value !== '');
        const setHeader = headers.find((header) => ['set', 'setnumber', 'setno'].includes(normalizeHeader(header)));
        const durationHeader = headers.find((header) => ['duration', 'durationmin', 'durationminutes', 'minutes'].includes(normalizeHeader(header)));
        const parseDuration = (value) => {
          if (value === undefined || value === null || value === '') return NaN;
          const numericValue = Number(value);
          if (Number.isFinite(numericValue)) return numericValue;
          const match = String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)$/i);
          return match ? Number(match[1]) : NaN;
        };
        const durationFromName = (value) => {
          const match = String(value).match(/[-–—]?\s*(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)\s*$/i);
          return match ? Number(match[1]) : NaN;
        };
        const nameWithoutDuration = (value) =>
          String(value).replace(/[-–—]?\s*\d+(?:\.\d+)?\s*(?:m|min|mins|minute|minutes)\s*$/i, '').trim();
        const grouped = new Map();
        rows.forEach((row, rowIndex) => {
          const rowNumber = rowIndex + 2;
          const rawName = String(readValue(row, ['Exercise', 'Exercise Name', 'Name']) || '').trim();
          const hasValues = Object.values(row).some((value) => value !== undefined && value !== null && value !== '');
          if (!rawName) {
            if (hasValues) throw new Error(`Exercise name is missing on worksheet row ${rowNumber}.`);
            return;
          }
          const durationOnly = App.classifyExerciseLocal(rawName).isWarmup;
          const name = durationOnly ? nameWithoutDuration(rawName) : rawName;
          if (!name) throw new Error(`Exercise name is missing on worksheet row ${rowNumber}.`);
          if (durationOnly) {
            const enteredDuration = parseDuration(durationHeader ? row[durationHeader] : undefined);
            const duration = Number.isFinite(enteredDuration) ? enteredDuration : durationFromName(rawName);
            if (!Number.isFinite(duration) || duration < 1 || duration > 180) {
              throw new Error(`Enter a Duration (min) from 1 to 180 for "${name}" on worksheet row ${rowNumber}, or include it in the name (for example, "Warmup - 5 mins").`);
            }
            const key = name.toLowerCase();
            if (!grouped.has(key)) grouped.set(key, { name, durationOnly: true, durationMinutes: 0, setDetails: [] });
            grouped.get(key).durationMinutes += Math.round(duration);
            return;
          }
          const repsValue = readValue(row, ['Reps', 'Default Reps', 'reps']);
          const repsNumber = Number(repsValue);
          if (repsValue === undefined || !Number.isFinite(repsNumber) || repsNumber < 1) {
            throw new Error(`Enter valid Reps on worksheet row ${rowNumber}.`);
          }
          const weightValue = readValue(row, ['Weight (kg)', 'Weight', 'WeightKg', 'Default Weight (kg)']);
          const weight = weightValue === undefined ? 0 : Number(weightValue);
          if (!Number.isFinite(weight) || weight < 0) throw new Error(`Enter a valid non-negative Weight (kg) on worksheet row ${rowNumber}.`);

          const key = name.toLowerCase();
          if (!grouped.has(key)) grouped.set(key, { name, setDetails: [] });
          const exercise = grouped.get(key);
          if (setHeader) {
            const setValue = readValue(row, [setHeader]);
            const setNumber = setValue === undefined ? exercise.setDetails.length + 1 : Number(setValue);
            if (!Number.isInteger(setNumber) || setNumber < 1 || setNumber > 15) {
              throw new Error(`Set must be a whole number from 1 to 15 on worksheet row ${rowNumber}.`);
            }
            if (exercise.setDetails.some((set) => set.setNumber === setNumber)) {
              throw new Error(`Duplicate Set ${setNumber} for "${name}" on worksheet row ${rowNumber}.`);
            }
            exercise.setDetails.push({ setNumber, reps: Math.round(repsNumber), weight });
          } else {
            const setsValue = readValue(row, ['Sets', 'Set Count']);
            const setCount = setsValue === undefined ? 3 : Number(setsValue);
            if (!Number.isInteger(setCount) || setCount < 1 || setCount > 15) {
              throw new Error(`Sets must be a whole number from 1 to 15 on worksheet row ${rowNumber}.`);
            }
            for (let setNumber = 1; setNumber <= setCount; setNumber++) {
              exercise.setDetails.push({ setNumber: exercise.setDetails.length + 1, reps: Math.round(repsNumber), weight });
            }
          }
          if (exercise.setDetails.length > 15) throw new Error(`"${name}" has more than 15 sets; split it into separate workout sessions.`);
        });
        const inputs = Array.from(grouped.values()).map((exercise) => ({
          name: exercise.name,
          durationOnly: exercise.durationOnly,
          durationMinutes: exercise.durationOnly ? exercise.durationMinutes : undefined,
          sets: exercise.setDetails.length,
          setDetails: exercise.setDetails
            .sort((a, b) => a.setNumber - b.setNumber)
            .map(({ reps, weight }) => ({ reps, weight })),
        }));
        if (!inputs.length) throw new Error('No valid exercises found; the sheet needs an Exercise column.');
        if (typeof App.estimateExerciseImportDetailsAI !== 'function') throw new Error('Exercise auto-detection is unavailable.');
        showToast(`Analyzing ${inputs.length} exercise${inputs.length === 1 ? '' : 's'} with AI...`, 'info');
        const detection = await App.estimateExerciseImportDetailsAI(inputs);
        if (!Array.isArray(detection?.exercises) || detection.exercises.length !== inputs.length) {
          throw new Error('Could not generate details for every exercise.');
        }
        const imported = detection.exercises.map((exercise) => App.ensureExerciseDefaults({
          ...exercise,
          id: App.uid('ex'),
          duration: exercise.durationOnly ? exercise.duration : (exercise.sets?.length || 0) * 3,
        }));
        const targetDay = App.getDayLog(dk);
        imported.forEach((ex) => { state._expandedExIds[ex.id] = true; });
        targetDay.gym.exercises.push(...imported);
        syncSessionDuration(targetDay);
        persistDay(dk, targetDay);
        showToast(
          detection.usedFallback
            ? `Imported ${imported.length} exercises; some details used local estimates because AI was unavailable.`
            : `AI analyzed and imported ${imported.length} exercises.`,
          detection.usedFallback ? 'info' : 'ok',
        );
        App.renderView();
      } catch (err) {
        showToast(err?.message || 'Could not parse Excel/CSV file', 'err');
      } finally {
        e.target.value = '';
      }
    });
  };

  App.renderGym = renderGym;
}

export { registerGym as registerGymView };
export default registerGym;
