export default function registerGym(App) {
      App.renderGym = (main) => {
        const { state, esc, uid, shiftDateKey, getDayLog, persistDoc, removeDoc, showToast, openModal, closeModal, renderView, MUSCLE_GROUPS, EXERCISE_CATEGORIES, MUSCLE_COLORS } = App;
        const dk = state.selectedDate, log = getDayLog(dk);
        log.gym.exercises.forEach(App.ensureExerciseDefaults);
        const sum = App.getDaySummary(dk), priorMap = App.getPriorBests(dk);
        const allCollapsed = log.gym.exercises.length > 0 && log.gym.exercises.every((e) => state.collapsedExIds.has(e.id));

        const sessionMuscles = {};
        log.gym.exercises.forEach((ex) => {
          const m = ex.muscleGroup; sessionMuscles[m] ||= { exCount: 0, sets: 0, vol: 0, dur: 0, burn: 0 };
          sessionMuscles[m].exCount++; sessionMuscles[m].sets += ex.sets.length;
          sessionMuscles[m].vol += Math.round(ex.sets.reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0));
          sessionMuscles[m].dur += Number(ex.duration) || 0; sessionMuscles[m].burn += Number(ex.caloriesBurned) || 0;
        });

        const last7 = [];
        for (let i = 0; i < 7; i++) {
          const k = shiftDateKey(dk, -i), l = state.dailyLogs[k];
          if (!l || (!l.gym?.exercises?.length && (!l.gym?.status || l.gym.status === 'unlogged'))) continue;
          const exs = (l.gym.exercises || []).map(App.ensureExerciseDefaults).filter((ex) => state.historyFilter === 'ALL' || ex.muscleGroup === state.historyFilter || ex.category === state.historyFilter);
          if (state.historyFilter !== 'ALL' && !exs.length) continue;
          last7.push({ dateKey: k, status: l.gym.status, exercises: exs, summary: App.getDaySummary(k) });
        }

        main.innerHTML = `
          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap gap-2">
                ${[['completed', 'Gym Completed', 'bg-mint text-white border-mint'], ['rest', 'Rest Day', 'bg-skyc text-white border-skyc'], ['skipped', 'Skipped', 'bg-brand text-white border-brand'], ['unlogged', '↺ Reset Status', 'bg-subtle text-muted border-line']].map(([st, lbl, activeCls]) => `<button data-gym-status="${st}" class="px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${log.gym.status === st && st !== 'unlogged' ? activeCls : 'bg-subtle border-line text-muted hover:text-ink'}">${lbl}</button>`).join('')}
              </div>
              <button id="btn-burn-all-ai" type="button" class="px-3.5 py-2 rounded-xl bg-amberc/15 text-amberc text-xs font-semibold hover:bg-amberc/25 transition">Auto-Calc Burn [AI]</button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div class="bg-subtle border border-line rounded-xl p-3"><div class="text-[11px] text-muted">Total Sets</div><div class="font-mono font-bold text-lg text-ink">${sum.sets}</div></div>
              <div class="bg-subtle border border-line rounded-xl p-3"><div class="text-[11px] text-muted">Total Volume</div><div class="font-mono font-bold text-lg text-ink">${sum.volume.toLocaleString()} <span class="text-xs font-normal text-muted">kg</span></div></div>
              <div class="bg-subtle border border-line rounded-xl p-3"><div class="text-[11px] text-muted">Duration</div><div class="font-mono font-bold text-lg text-ink">${sum.duration} <span class="text-xs font-normal text-muted">min</span></div></div>
              <div class="bg-subtle border border-line rounded-xl p-3"><div class="text-[11px] text-amberc">Workout Burn</div><div class="font-mono font-bold text-lg text-amberc">${sum.burn} <span class="text-xs font-normal">kcal</span></div></div>
            </div>
            ${Object.keys(sessionMuscles).length ? `<div class="flex flex-wrap gap-2 pt-2 border-t border-line">${Object.entries(sessionMuscles).map(([m, v]) => `<div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs"><span class="w-2 h-2 rounded-full" style="background:${MUSCLE_COLORS[m] || '#64748B'}"></span><strong class="text-ink">${m}</strong><span class="font-mono text-muted">${v.sets}s · ${v.vol}kg · ${v.dur}m · ${v.burn}kcal</span></div>`).join('')}</div>` : ''}
          </div>

          <div class="soft-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="font-display font-bold text-sm text-ink">Quick Templates & Excel Sync</h3>
              <div class="flex flex-wrap gap-2 text-xs">
                <button id="btn-dl-sample-xlsx" class="px-3 py-1.5 rounded-xl bg-subtle border border-line text-ink font-medium hover:border-mint transition">Sample .xlsx</button>
                <label class="px-3 py-1.5 rounded-xl bg-skyc/15 text-skyc font-semibold cursor-pointer hover:bg-skyc/25 transition">Import Excel (.xlsx/.csv)<input id="inp-import-xlsx" type="file" accept=".xlsx,.xls,.csv" class="hidden" /></label>
                <button id="btn-save-tpl" class="px-3 py-1.5 rounded-xl bg-subtle border border-line text-ink font-medium hover:border-brand transition">Save Today as Template</button>
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              ${state.templates.map((t) => `<div class="inline-flex items-center rounded-xl bg-subtle border border-line overflow-hidden text-xs"><button data-load-tpl="${t.id}" class="px-3 py-1.5 font-semibold text-ink hover:text-brand transition">Load ${esc(t.name)} (${t.exercises.length})</button><button data-del-tpl="${t.id}" title="Delete Template" class="px-2 py-1.5 text-muted hover:text-brand border-l border-line">×</button></div>`).join('')}
            </div>
          </div>

          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <h3 class="font-display font-bold text-sm text-ink">Exercises (${log.gym.exercises.length})</h3>
                ${log.gym.exercises.length ? `<button id="btn-toggle-all-ex" class="px-2.5 py-1 rounded-lg bg-subtle border border-line text-[11px] font-medium text-muted hover:text-ink transition">${allCollapsed ? 'Expand All' : 'Minimize All'}</button>` : ''}
              </div>
              <div class="flex items-center gap-2 flex-1 sm:flex-initial sm:min-w-[320px]">
                <input id="inp-new-ex" type="text" placeholder="Add exercise (auto-detects muscle & category)" class="field-input flex-1 px-3.5 py-2 text-sm" />
                <button id="btn-add-ex" type="button" class="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:opacity-90 transition shrink-0">+ Add</button>
              </div>
            </div>

            ${log.gym.exercises.length ? log.gym.exercises.map((ex, exIdx) => {
              const pr = App.evalExercisePR(ex, priorMap), collapsed = state.collapsedExIds.has(ex.id);
              const exVol = Math.round(ex.sets.reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0));
              return `
                <div class="soft-card overflow-hidden ${pr.isPR ? 'ring-1 ring-brand/40' : ''}">
                  <div class="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <button data-toggle-ex="${ex.id}" title="${collapsed ? 'Expand' : 'Minimize'}" class="p-1.5 rounded-lg bg-subtle border border-line text-muted hover:text-ink transition shrink-0"><svg class="w-4 h-4 transition-transform ${collapsed ? '-rotate-90' : ''}" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg></button>
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2"><span class="font-display font-bold text-sm text-ink">${esc(ex.name)}</span>${pr.isPR ? `<span class="px-2 py-0.5 rounded-md bg-brand/15 text-brand font-mono text-[10px] font-bold">[NEW PR] ${esc(pr.label)}</span>` : ''}</div>
                        ${collapsed ? `<div class="text-[11px] font-mono text-muted mt-0.5">${ex.muscleGroup} · ${ex.sets.length} sets · ${exVol} kg · ${ex.duration}m · ${ex.caloriesBurned} kcal</div>` : `
                          <div class="flex flex-wrap items-center gap-2 mt-1.5">
                            <select data-ex-muscle="${exIdx}" class="field-input px-2 py-0.5 text-[11px] font-semibold" style="color:${MUSCLE_COLORS[ex.muscleGroup] || 'inherit'}">${MUSCLE_GROUPS.map((m) => `<option ${m === ex.muscleGroup ? 'selected' : ''}>${m}</option>`).join('')}</select>
                            <select data-ex-cat="${exIdx}" class="field-input px-2 py-0.5 text-[11px] text-muted">${EXERCISE_CATEGORIES.map((c) => `<option ${c === ex.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
                            ${pr.prev?.lastSummary ? `<span class="text-[11px] font-mono text-faint">Prev (${pr.prev.lastDate.slice(5)}): ${esc(pr.prev.lastSummary)}</span>` : ''}
                          </div>`}
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                      <label class="inline-flex items-center gap-1 bg-subtle border border-line rounded-lg px-2 py-1 font-mono text-[11px]"><span class="text-muted">Min</span><input data-ex-dur="${exIdx}" type="number" min="1" max="180" value="${ex.duration}" class="w-10 bg-transparent text-ink font-semibold text-right outline-none" /></label>
                      <label class="inline-flex items-center gap-1 bg-amberc/10 border border-amberc/25 rounded-lg px-2 py-1 font-mono text-[11px] text-amberc"><span>Burn</span><input data-ex-burn="${exIdx}" type="number" min="0" value="${ex.caloriesBurned}" class="w-12 bg-transparent font-bold text-right outline-none" /><span>kcal</span></label>
                      <button data-ex-calc="${exIdx}" class="px-2.5 py-1.5 rounded-lg bg-amberc/15 text-amberc font-semibold text-[11px] hover:bg-amberc/25 transition">Calc [AI]</button>
                      <button data-del-ex="${exIdx}" class="px-2.5 py-1.5 rounded-lg bg-subtle border border-line text-muted hover:text-brand text-[11px] transition">Remove</button>
                    </div>
                  </div>
                  ${collapsed ? '' : `
                    <div class="px-4 pb-4 pt-2 border-t border-line space-y-2">
                      <div class="grid grid-cols-12 gap-2 text-[10px] font-semibold text-muted uppercase px-2"><div class="col-span-2">Set</div><div class="col-span-4">Weight (kg)</div><div class="col-span-4">Reps</div><div class="col-span-2 text-right">Done</div></div>
                      ${ex.sets.map((set, sIdx) => `
                        <div class="grid grid-cols-12 gap-2 items-center bg-subtle border ${pr.prSetIdxs.has(sIdx) ? 'border-brand/40' : 'border-line'} rounded-xl px-2.5 py-1.5">
                          <div class="col-span-2 font-mono text-xs font-semibold text-ink">#${sIdx + 1} ${pr.prSetIdxs.has(sIdx) ? '<span class="text-[10px] text-brand">PR</span>' : ''}</div>
                          <div class="col-span-4"><input data-set-w="${exIdx}:${sIdx}" type="number" step="0.5" min="0" value="${set.weight}" class="field-input w-full px-2.5 py-1 font-mono text-xs" /></div>
                          <div class="col-span-4"><input data-set-r="${exIdx}:${sIdx}" type="number" min="0" value="${set.reps}" class="field-input w-full px-2.5 py-1 font-mono text-xs" /></div>
                          <div class="col-span-2 flex items-center justify-end gap-1.5">
                            <button data-set-done="${exIdx}:${sIdx}" class="w-7 h-7 rounded-lg border flex items-center justify-center text-xs transition ${set.done ? 'bg-mint border-mint text-white' : 'bg-card border-line text-muted'}">✓</button>
                            <button data-set-del="${exIdx}:${sIdx}" class="text-muted hover:text-brand text-sm px-1">×</button>
                          </div>
                        </div>`).join('')}
                      <button data-add-set="${exIdx}" class="w-full py-2 rounded-xl border border-dashed border-line text-xs font-semibold text-muted hover:text-ink hover:border-brand transition">+ Add Set</button>
                    </div>`}
                </div>`;
            }).join('') : '<div class="soft-card p-8 text-center text-xs text-muted">No exercises logged for this day yet. Add an exercise manually above or load a template.</div>'}
          </div>

          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div><h3 class="font-display font-bold text-sm text-ink">Last 7 Days Activity Log</h3><p class="text-xs text-muted">Filter by muscle group and export weekly training snapshots</p></div>
              <div class="flex gap-2 text-xs">
                <button id="btn-exp-7d-xlsx" class="px-3 py-1.5 rounded-xl bg-mint/15 text-mint font-semibold hover:bg-mint/25 transition">Export 7D (.xlsx)</button>
                <button id="btn-exp-7d-csv" class="px-3 py-1.5 rounded-xl bg-subtle border border-line text-ink font-medium hover:border-mint transition">Export 7D (.csv)</button>
              </div>
            </div>
            <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 text-xs">${['ALL', ...MUSCLE_GROUPS].map((f) => `<button data-h-filter="${f}" class="px-2.5 py-1 rounded-lg border shrink-0 font-medium ${state.historyFilter === f ? 'bg-brand text-white border-brand' : 'bg-subtle border-line text-muted hover:text-ink'}">${f}</button>`).join('')}</div>
            <div class="space-y-2.5">
              ${last7.length ? last7.map((item) => `<div class="bg-subtle border border-line rounded-xl p-3.5 space-y-2"><div class="flex flex-wrap items-center justify-between gap-2 text-xs"><div class="flex items-center gap-2"><span class="font-mono font-bold text-ink">${item.dateKey}</span><span class="px-2 py-0.5 rounded-md font-semibold uppercase text-[10px] ${item.status === 'completed' ? 'bg-mint/15 text-mint' : item.status === 'rest' ? 'bg-skyc/15 text-skyc' : 'bg-brand/15 text-brand'}">${item.status}</span></div><span class="font-mono text-muted">${item.summary.sets} sets · ${item.summary.volume.toLocaleString()} kg · ${item.summary.duration}m · ${item.summary.burn} kcal</span></div>${item.exercises.length ? `<div class="space-y-1">${item.exercises.map((ex) => `<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pl-2 border-l-2" style="border-color:${MUSCLE_COLORS[ex.muscleGroup] || '#94A3B8'}"><span><strong class="text-ink">${esc(ex.name)}</strong> <span class="text-[11px]">(${ex.muscleGroup})</span></span><span class="font-mono text-[11px]">${ex.sets.map((s) => `${s.weight}×${s.reps}`).join(', ')} · ${ex.duration}m · ${ex.caloriesBurned}kcal</span></div>`).join('')}</div>` : ''}</div>`).join('') : '<p class="text-xs text-muted text-center py-4">No matching workouts in the last 7 days.</p>'}
            </div>
          </div>
        `;

        const saveGym = async () => { log.gym.duration = log.gym.exercises.reduce((a, e) => a + (Number(e.duration) || 0), 0); await persistDoc('dailyLogs', dk, log); renderView(); };
        document.querySelectorAll('[data-gym-status]').forEach((b) => b.addEventListener('click', () => { log.gym.status = b.dataset.gymStatus; saveGym(); }));
        document.getElementById('btn-toggle-all-ex')?.addEventListener('click', () => { if (allCollapsed) log.gym.exercises.forEach((e) => state.collapsedExIds.delete(e.id)); else log.gym.exercises.forEach((e) => state.collapsedExIds.add(e.id)); renderView(); });
        document.querySelectorAll('[data-toggle-ex]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.toggleEx; if (state.collapsedExIds.has(id)) state.collapsedExIds.delete(id); else state.collapsedExIds.add(id); renderView(); }));

        const addManualEx = async () => {
          const inp = document.getElementById('inp-new-ex'), name = inp.value.trim(); if (!name) return;
          const localCls = App.classifyExerciseLocal(name);
          const ex = App.ensureExerciseDefaults({ id: uid('ex'), name, muscleGroup: localCls.muscleGroup, category: localCls.category, duration: 9, sets: [{ weight: 20, reps: 10, done: false }, { weight: 20, reps: 10, done: false }, { weight: 20, reps: 10, done: false }] });
          Object.assign(ex, App.calcExerciseBurnMET(ex)); log.gym.exercises.push(ex);
          if (log.gym.status === 'unlogged') log.gym.status = 'completed';
          inp.value = ''; await saveGym();
          if (!localCls.matched) { const aiCls = await App.classifyExerciseAI(name); if (aiCls) { ex.muscleGroup = aiCls.muscleGroup; ex.category = aiCls.category; Object.assign(ex, App.calcExerciseBurnMET(ex)); await saveGym(); } }
        };
        document.getElementById('btn-add-ex')?.addEventListener('click', addManualEx);
        document.getElementById('inp-new-ex')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') addManualEx(); });

        document.querySelectorAll('[data-ex-muscle]').forEach((el) => el.addEventListener('change', (e) => { log.gym.exercises[Number(el.dataset.exMuscle)].muscleGroup = e.target.value; saveGym(); }));
        document.querySelectorAll('[data-ex-cat]').forEach((el) => el.addEventListener('change', (e) => { const ex = log.gym.exercises[Number(el.dataset.exCat)]; ex.category = e.target.value; Object.assign(ex, App.calcExerciseBurnMET(ex)); saveGym(); }));
        document.querySelectorAll('[data-ex-dur]').forEach((el) => el.addEventListener('change', (e) => { const ex = log.gym.exercises[Number(el.dataset.exDur)]; ex.duration = Math.max(1, Number(e.target.value) || 1); Object.assign(ex, App.calcExerciseBurnMET(ex)); saveGym(); }));
        document.querySelectorAll('[data-ex-burn]').forEach((el) => el.addEventListener('change', (e) => { const ex = log.gym.exercises[Number(el.dataset.exBurn)]; ex.caloriesBurned = Math.max(0, Number(e.target.value) || 0); ex.burnSource = 'Manual'; saveGym(); }));
        document.querySelectorAll('[data-del-ex]').forEach((el) => el.addEventListener('click', () => { log.gym.exercises.splice(Number(el.dataset.delEx), 1); saveGym(); }));
        document.querySelectorAll('[data-add-set]').forEach((el) => el.addEventListener('click', () => { const ex = log.gym.exercises[Number(el.dataset.addSet)]; const last = ex.sets[ex.sets.length - 1] || { weight: 20, reps: 10 }; ex.sets.push({ weight: last.weight, reps: last.reps, done: false }); Object.assign(ex, App.calcExerciseBurnMET(ex)); saveGym(); }));
        document.querySelectorAll('[data-set-w]').forEach((el) => el.addEventListener('change', (e) => { const [i, j] = el.dataset.setW.split(':').map(Number); log.gym.exercises[i].sets[j].weight = Math.max(0, Number(e.target.value) || 0); Object.assign(log.gym.exercises[i], App.calcExerciseBurnMET(log.gym.exercises[i])); saveGym(); }));
        document.querySelectorAll('[data-set-r]').forEach((el) => el.addEventListener('change', (e) => { const [i, j] = el.dataset.setR.split(':').map(Number); log.gym.exercises[i].sets[j].reps = Math.max(0, Number(e.target.value) || 0); Object.assign(log.gym.exercises[i], App.calcExerciseBurnMET(log.gym.exercises[i])); saveGym(); }));
        document.querySelectorAll('[data-set-done]').forEach((el) => el.addEventListener('click', () => { const [i, j] = el.dataset.setDone.split(':').map(Number); log.gym.exercises[i].sets[j].done = !log.gym.exercises[i].sets[j].done; saveGym(); }));
        document.querySelectorAll('[data-set-del]').forEach((el) => el.addEventListener('click', () => { const [i, j] = el.dataset.setDel.split(':').map(Number); log.gym.exercises[i].sets.splice(j, 1); saveGym(); }));

        document.querySelectorAll('[data-ex-calc]').forEach((b) => b.addEventListener('click', async () => { const ex = log.gym.exercises[Number(b.dataset.exCalc)]; b.textContent = '...'; const src = await App.calcExercisesBurnAI([ex]); showToast(`Burn calibrated (${src}): ${ex.caloriesBurned} kcal`, 'ok'); await saveGym(); }));
        document.getElementById('btn-burn-all-ai')?.addEventListener('click', async (e) => { if (!log.gym.exercises.length) return showToast('Add exercises first', 'err'); e.currentTarget.textContent = 'Calculating...'; const src = await App.calcExercisesBurnAI(log.gym.exercises); showToast(`Session burn calibrated via ${src} (${App.getLatestWeight()} kg)`, 'ok'); await saveGym(); });

        document.querySelectorAll('[data-load-tpl]').forEach((b) => b.addEventListener('click', () => {
          const tpl = state.templates.find((t) => t.id === b.dataset.loadTpl); if (!tpl) return;
          log.gym.status = 'completed';
          log.gym.exercises = tpl.exercises.map((te) => App.ensureExerciseDefaults({ id: uid('ex'), name: te.name, muscleGroup: te.muscleGroup, category: te.category, duration: te.duration || Math.max(4, (te.sets || 3) * 3), sets: Array.from({ length: Number(te.sets) || 3 }, () => ({ weight: Number(te.weight) || 0, reps: Number(te.reps) || 10, done: false })) }));
          showToast(`Loaded ${tpl.name} template`, 'ok'); saveGym();
        }));
        document.querySelectorAll('[data-del-tpl]').forEach((b) => b.addEventListener('click', async () => { state.templates = state.templates.filter((t) => t.id !== b.dataset.delTpl); await removeDoc('templates', b.dataset.delTpl); renderView(); }));
        document.getElementById('btn-save-tpl')?.addEventListener('click', () => {
          if (!log.gym.exercises.length) return showToast('Log exercises first to save a template', 'err');
          openModal('Save Workout Template', `<div class="space-y-3"><input id="tpl-name-inp" type="text" placeholder="Template name (e.g., Upper Power)" class="field-input w-full px-3.5 py-2.5 text-sm" /><button id="btn-confirm-tpl" class="w-full py-2.5 rounded-xl bg-brand text-white text-xs font-semibold">Save Template</button></div>`, () => {
            document.getElementById('btn-confirm-tpl')?.addEventListener('click', async () => {
              const name = document.getElementById('tpl-name-inp').value.trim(); if (!name) return;
              const tpl = { id: uid('tpl'), name, exercises: log.gym.exercises.map((e) => ({ name: e.name, sets: e.sets.length, reps: e.sets[0]?.reps || 10, weight: e.sets[0]?.weight || 0, duration: e.duration, muscleGroup: e.muscleGroup, category: e.category })) };
              state.templates.push(tpl); await persistDoc('templates', tpl.id, tpl); closeModal(); showToast(`Saved template "${name}"`, 'ok'); renderView();
            });
          });
        });

        document.getElementById('btn-dl-sample-xlsx')?.addEventListener('click', App.downloadSampleExcel);
        document.getElementById('inp-import-xlsx')?.addEventListener('change', App.importExcelTemplates);
        document.querySelectorAll('[data-h-filter]').forEach((b) => b.addEventListener('click', () => { state.historyFilter = b.dataset.hFilter; renderView(); }));
        document.getElementById('btn-exp-7d-xlsx')?.addEventListener('click', () => App.exportLast7Days('xlsx'));
        document.getElementById('btn-exp-7d-csv')?.addEventListener('click', () => App.exportLast7Days('csv'));
      };
    }
