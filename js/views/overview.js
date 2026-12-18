export default function registerOverview(App) {
      App.renderOverview = (main) => {
        const { state, charts, esc, shiftDateKey, syncDateInput, renderView, persistDoc, getDayLog, isDark, MUSCLE_COLORS } = App;
        const dk = state.selectedDate, s = state.settings, t = App.calcAutoTargets(s, dk), d = App.getDaySummary(dk);
        const curW = App.getLatestWeight(), totalToGo = Math.abs(s.startWeight - t.targetWeight) || 1;
        const wPct = Math.round((Math.max(0, Math.min(totalToGo, Math.abs(s.startWeight - curW))) / totalToGo) * 100);
        const remW = Math.abs(curW - t.targetWeight).toFixed(1);
        const wiStatus = App.getWeeklyWeighInStatus(), comp = App.getDailyCompliance(dk), streak = App.getGymStreak();
        const { byMuscle, byCat } = App.getRollingMuscleStats(dk, 7);
        const debrief = App.computeWeeklyDebrief(shiftDateKey(dk, state.debriefOffset * 7));
        const stepCalories = App.estimateStepCalories(d.vitals.steps, curW);
        const adaptiveTDEE = App.calculateAdaptiveTDEE(dk);
        const trendRate = App.getTrendRate(28, dk);
        const projection = App.getProjectedGoalDate(dk);
        const checkin = App.getWeeklyCheckinProposal(dk);
        const sevenDayIntakes = Array.from({ length: 7 }, (_, index) => App.getDaySummary(shiftDateKey(dk, -index)).macros.calories).filter((value) => value > 0);
        const avgIntake = sevenDayIntakes.length ? Math.round(sevenDayIntakes.reduce((sum, value) => sum + value, 0) / sevenDayIntakes.length) : 0;
        const weightTrend = App.getWeightTrendSeries().filter((point) => point.dateKey <= dk).slice(-12);
        const sparkline = (values) => {
          const nums = values.map(Number).filter(Number.isFinite);
          if (nums.length < 2) return '<svg viewBox="0 0 100 28" class="h-7 w-24" aria-hidden="true"><path d="M2 21H98" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="2"/></svg>';
          const low = Math.min(...nums), high = Math.max(...nums), range = Math.max(1, high - low);
          const points = nums.map((value, index) => `${(index / (nums.length - 1)) * 96 + 2},${24 - ((value - low) / range) * 20}`).join(' ');
          return `<svg viewBox="0 0 100 28" class="h-7 w-24" aria-hidden="true"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        };
        const weeklyRhythm = Array.from({ length: 12 }, (_, index) => {
          const endKey = shiftDateKey(dk, -(11 - index) * 7);
          let completed = 0, rest = 0, skipped = 0;
          for (let offset = 0; offset < 7; offset++) {
            const status = state.dailyLogs[shiftDateKey(endKey, -offset)]?.gym?.status;
            if (status === 'completed') completed++;
            else if (status === 'rest') rest++;
            else if (status === 'skipped') skipped++;
          }
          return { endKey, startKey: shiftDateKey(endKey, -6), completed, rest, skipped };
        });

        const bottlesFilled = Math.floor((d.vitals.waterMl || 0) / s.waterBottleMl);
        const waterGoalMl = s.waterBottleMl * s.waterGoalBottles;
        const waterPct = Math.min(100, Math.round(((d.vitals.waterMl || 0) / Math.max(1, waterGoalMl)) * 100));
        const stepsPct = Math.min(100, Math.round(((d.vitals.steps || 0) / Math.max(1, s.stepsGoal)) * 100));
        const sleepPct = Math.min(100, Math.round(((d.vitals.sleepHrs || 0) / Math.max(1, s.sleepGoal)) * 100));
        const tagBadge = (tag) => ({ OPTIMAL: 'bg-mint/15 text-mint', ON_TRACK: 'bg-skyc/15 text-skyc', WATCH: 'bg-amberc/15 text-amberc', ACTION: 'bg-brand/15 text-brand' }[tag] || 'bg-subtle text-muted');

        main.innerHTML = `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="soft-card overview-hero p-5 lg:col-span-5 flex flex-col justify-between gap-4">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="overview-eyebrow">Your progress · ${esc(dk)}</div>
                  <div class="text-xs font-semibold text-muted uppercase tracking-wider">Target Weight</div>
                  <div class="flex items-baseline gap-2 mt-1">
                    <span class="font-display font-extrabold text-3xl text-ink font-mono">${curW.toFixed(1)}</span>
                    <span class="text-xs text-muted">kg → <strong class="text-ink">${t.targetWeight} kg</strong></span>
                  </div>
                </div>
                <span class="overview-phase px-2.5 py-1 rounded-full text-[11px] font-semibold bg-brand/10 text-brand">${t.phase}</span>
              </div>
              <div>
                <div class="flex justify-between text-xs text-muted mb-1.5"><span>Start ${s.startWeight} kg</span><span class="font-mono font-semibold text-ink">${remW} kg to go (${wPct}%)</span></div>
                <div class="h-2.5 rounded-full bg-subtle overflow-hidden"><div class="h-full rounded-full bg-gradient-to-r from-brand to-orange-400" style="width:${wPct}%"></div></div>
              </div>
              <div class="flex items-center justify-between bg-subtle border border-line rounded-xl px-3 py-2 text-xs">
                <span class="text-muted">Weekly Weigh-In (<strong class="text-ink">${wiStatus.dayName}</strong>)</span>
                <span class="font-semibold ${wiStatus.logged ? 'text-mint' : 'text-amberc'}">${wiStatus.logged ? `Logged (${wiStatus.latestWeight} kg)` : wiStatus.isDueToday ? 'Due Today' : 'Pending'}</span>
              </div>
            </div>

            <div class="soft-card overview-nutrition p-5 lg:col-span-7 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-semibold text-muted uppercase tracking-wider">Daily Nutrition & Auto-Macros</div>
                  <div class="flex items-center justify-between gap-2 mt-0.5">
                    <div class="flex items-baseline gap-2"><span class="font-mono font-bold text-2xl text-ink">${state.nutritionMode === 'remaining' ? Math.max(0, t.calories - d.macros.calories) : d.macros.calories}</span><span class="text-xs text-muted">${state.nutritionMode === 'remaining' ? 'kcal remaining' : `/ ${t.calories} kcal`}</span></div>
                    <div class="inline-flex rounded-lg bg-subtle p-1" role="group" aria-label="Nutrition progress mode">
                      <button id="overview-consumed" type="button" aria-pressed="${state.nutritionMode === 'consumed'}" class="rounded-md px-2 py-1 text-[10px] font-semibold ${state.nutritionMode === 'consumed' ? 'bg-card text-ink' : 'text-muted'}">Consumed</button>
                      <button id="overview-remaining" type="button" aria-pressed="${state.nutritionMode === 'remaining'}" class="rounded-md px-2 py-1 text-[10px] font-semibold ${state.nutritionMode === 'remaining' ? 'bg-card text-ink' : 'text-muted'}">Remaining</button>
                    </div>
                  </div>
                </div>
                <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amberc/10 border border-amberc/25 text-xs">
                  <span class="font-semibold text-amberc">Workout Burn: ${d.burn} kcal</span>
                  <span class="text-[10px] text-muted uppercase">Telemetry Only</span>
                </div>
              </div>
              <div class="h-2.5 rounded-full bg-subtle overflow-hidden"><div class="h-full rounded-full ${d.macros.calories > t.calories ? 'bg-amberc' : 'bg-skyc'}" style="width:${Math.min(100, Math.round((d.macros.calories / t.calories) * 100))}%"></div></div>
              <div class="grid grid-cols-3 gap-3">
                ${[['Protein', d.macros.protein, t.protein, 'bg-skyc', 'text-skyc'], ['Carbs', d.macros.carbs, t.carbs, 'bg-amberc', 'text-amberc'], ['Fat', d.macros.fat, t.fat, 'bg-violetc', 'text-violetc'], ['Fiber', d.macros.fiber, t.fiber, 'bg-mint', 'text-mint']].map(([lbl, cur, goal, bar, txt]) => `
                  <div class="bg-subtle border border-line rounded-xl p-3">
                    <div class="flex justify-between text-[11px] font-medium"><span class="${txt}">${lbl}</span><span class="font-mono text-ink">${state.nutritionMode === 'remaining' ? `${Math.max(0, goal - cur)}g left` : `${cur}/${goal}g`}</span></div>
                    <div class="h-1.5 rounded-full bg-card mt-2 overflow-hidden"><div class="h-full rounded-full ${bar}" style="width:${Math.min(100, Math.round(((state.nutritionMode === 'remaining' ? Math.max(0, goal - cur) : cur) / Math.max(1, goal)) * 100))}%"></div></div>
                  </div>`).join('')}
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3" aria-label="Health insights">
            <div class="soft-card p-4">
              <div class="flex items-center justify-between"><span class="text-[10px] font-semibold uppercase tracking-wide text-muted">Dynamic Expenditure</span><span class="text-skyc">${sparkline(sevenDayIntakes)}</span></div>
              <div class="mt-1 font-mono text-xl font-bold text-ink">${adaptiveTDEE.calories ? `${adaptiveTDEE.calories.toLocaleString()} kcal` : '—'}</div>
              <p class="text-[10px] text-muted">${adaptiveTDEE.method === 'adaptive' ? `Adaptive estimate · ${adaptiveTDEE.dataDays} logged days` : 'Mifflin–St Jeor baseline · builds with data'}</p>
            </div>
            <div class="soft-card p-4">
              <div class="flex items-center justify-between"><span class="text-[10px] font-semibold uppercase tracking-wide text-muted">Weight Trend</span><span class="text-violetc">${sparkline(weightTrend.map((point) => point.trend))}</span></div>
              <div class="mt-1 font-mono text-xl font-bold text-ink">${trendRate ? `${trendRate.weeklyChange > 0 ? '+' : ''}${trendRate.weeklyChange.toFixed(2)} kg/wk` : 'Need more weigh-ins'}</div>
              <p class="text-[10px] text-muted">${projection ? `Goal estimate · ${projection.dateKey}` : 'Projected goal date appears when trend is established'}</p>
            </div>
            <div class="soft-card p-4">
              <div class="flex items-center justify-between"><span class="text-[10px] font-semibold uppercase tracking-wide text-muted">7-Day Avg Intake</span><span class="text-amberc">${sparkline(sevenDayIntakes)}</span></div>
              <div class="mt-1 font-mono text-xl font-bold text-ink">${avgIntake ? `${avgIntake.toLocaleString()} kcal` : '—'}</div>
              <p class="text-[10px] text-muted">${sevenDayIntakes.length} logged day${sevenDayIntakes.length === 1 ? '' : 's'} in the last week</p>
            </div>
            <button type="button" data-open-weekly-checkin class="soft-card p-4 text-left hover:border-skyc">
              <div class="flex items-center justify-between"><span class="text-[10px] font-semibold uppercase tracking-wide text-muted">Weekly Check-In</span><span class="text-mint">${sparkline(weightTrend.map((point) => point.trend))}</span></div>
              <div class="mt-1 font-mono text-xl font-bold text-ink">${checkin.deltaKcal ? `${checkin.deltaKcal > 0 ? '+' : ''}${checkin.deltaKcal} kcal` : 'Review progress'}</div>
              <p class="text-[10px] text-muted">Open coach check-in · keep current or accept a small adjustment</p>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${s.modules.water ? `<div class="soft-card p-4 space-y-3"><div class="flex items-center justify-between"><span class="text-xs font-semibold text-muted uppercase tracking-wider">Hydration</span><span class="font-mono text-xs font-bold text-skyc">${((d.vitals.waterMl || 0) / 1000).toFixed(2)} / ${(waterGoalMl / 1000).toFixed(2)}L</span></div><div class="flex flex-wrap gap-1.5">${Array.from({ length: s.waterGoalBottles }, (_, i) => `<button data-bottle="${i + 1}" class="w-8 h-9 rounded-lg border flex items-center justify-center text-xs font-mono font-bold transition ${i < bottlesFilled ? 'bg-skyc text-white border-skyc' : 'bg-subtle text-muted border-line hover:border-skyc'}">${i + 1}</button>`).join('')}</div><div class="flex gap-2 text-xs"><button id="btn-water-add-b" class="flex-1 py-1.5 rounded-lg bg-skyc/10 text-skyc font-semibold hover:bg-skyc/20 transition">+1 Bottle</button><button id="btn-water-add-s" class="px-2.5 py-1.5 rounded-lg bg-subtle border border-line text-ink hover:border-skyc transition">+250ml</button><button id="btn-water-sub" class="px-2.5 py-1.5 rounded-lg bg-subtle border border-line text-muted hover:text-brand transition">−</button></div><div class="h-1.5 rounded-full bg-subtle overflow-hidden"><div class="h-full bg-skyc rounded-full" style="width:${waterPct}%"></div></div></div>` : ''}
            ${s.modules.steps ? `<div class="soft-card p-4 space-y-3"><div class="flex items-center justify-between"><span class="text-xs font-semibold text-muted uppercase tracking-wider">Steps Taken</span><span class="font-mono text-xs font-bold text-mint">${(d.vitals.steps || 0).toLocaleString()} / ${s.stepsGoal.toLocaleString()}</span></div><input id="inp-steps" type="number" min="0" step="100" value="${d.vitals.steps || 0}" class="field-input w-full px-3 py-2 font-mono text-sm font-semibold" /><div class="flex gap-1.5 text-xs"><button data-add-steps="500" class="flex-1 py-1.5 rounded-lg bg-subtle border border-line text-ink font-medium hover:border-mint transition">+500</button><button data-add-steps="1000" class="flex-1 py-1.5 rounded-lg bg-mint/10 text-mint font-semibold hover:bg-mint/20 transition">+1,000</button><button data-add-steps="2500" class="flex-1 py-1.5 rounded-lg bg-subtle border border-line text-ink font-medium hover:border-mint transition">+2,500</button></div><div class="h-1.5 rounded-full bg-subtle overflow-hidden"><div class="h-full bg-mint rounded-full" style="width:${stepsPct}%"></div></div><p class="text-[10px] text-muted">About ${stepCalories} kcal from walking · estimate only, not added to your food target.</p></div>` : ''}
            ${s.modules.sleep ? `<div class="soft-card p-4 space-y-3"><div class="flex items-center justify-between"><span class="text-xs font-semibold text-muted uppercase tracking-wider">Sleep Tracker</span><span class="font-mono text-xs font-bold text-violetc">${d.vitals.sleepHrs || 0}h / ${s.sleepGoal}h</span></div><div class="flex items-center gap-2"><button id="btn-sleep-dec" class="px-3 py-2 rounded-xl bg-subtle border border-line text-ink font-mono text-xs font-bold">−0.5</button><input id="inp-sleep" type="number" min="0" max="16" step="0.5" value="${d.vitals.sleepHrs || 0}" class="field-input flex-1 px-3 py-2 text-center font-mono text-sm font-semibold" /><button id="btn-sleep-inc" class="px-3 py-2 rounded-xl bg-subtle border border-line text-ink font-mono text-xs font-bold">+0.5</button></div><div class="flex gap-1.5 text-xs">${[6, 7, 7.5, 8].map((h) => `<button data-set-sleep="${h}" class="flex-1 py-1.5 rounded-lg font-mono ${Number(d.vitals.sleepHrs) === h ? 'bg-violetc text-white font-semibold' : 'bg-subtle border border-line text-muted hover:text-ink'}">${h}h</button>`).join('')}</div><div class="h-1.5 rounded-full bg-subtle overflow-hidden"><div class="h-full bg-violetc rounded-full" style="width:${sleepPct}%"></div></div></div>` : ''}
          </div>

          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div><h2 class="font-display font-bold text-sm text-ink">Daily Requirements Fulfillment</h2><p class="text-xs text-muted">Click any bar to inspect that day · Green ≥80%, Orange 50–79%, Red &lt;50%</p></div>
              <div class="flex items-center gap-1.5 bg-subtle p-1 rounded-xl border border-line text-xs">${[14, 30, 90].map((r) => `<button data-comp-range="${r}" class="px-2.5 py-1 rounded-lg font-mono font-semibold ${state.complianceRange === r ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}">${r}D</button>`).join('')}</div>
            </div>
            <div class="h-52"><canvas id="chart-compliance"></canvas></div>
            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-line text-xs">
              <span class="font-mono font-bold px-2.5 py-1 rounded-lg ${comp.tier === 'green' ? 'bg-mint/15 text-mint' : comp.tier === 'orange' ? 'bg-amberc/15 text-amberc' : 'bg-brand/15 text-brand'}">${dk}: ${comp.pct}% (${comp.passed}/${comp.total})</span>
              ${comp.checks.map((c) => `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${c.ok ? 'bg-mint/10 border-mint/25 text-mint' : 'bg-subtle border-line text-muted'}">${c.ok ? '✓' : '○'} ${c.label}: <span class="font-mono">${c.val}</span></span>`).join('')}
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="soft-card p-5 lg:col-span-5 space-y-4">
              <div class="flex items-center justify-between">              <div class="flex items-center justify-between"><div><h2 class="font-display font-bold text-sm text-ink">12-Week Training Rhythm</h2><p class="text-xs text-muted">A simple weekly summary — select a week to review it</p></div><div class="px-3 py-1 rounded-full bg-mint/15 text-mint font-mono text-xs font-bold">${streak}d streak</div></div>
              <div class="max-h-80 space-y-2 overflow-y-auto pr-1">${weeklyRhythm.map((week) => `<button type="button" data-jump="${week.endKey}" class="w-full rounded-xl bg-subtle px-3 py-2 text-left hover:bg-card"><div class="flex items-center justify-between gap-2 text-[11px]"><span class="font-mono text-muted">${week.startKey.slice(5)} – ${week.endKey.slice(5)}</span><span class="font-semibold text-ink">${week.completed} workout${week.completed === 1 ? '' : 's'}${week.rest ? ` · ${week.rest} rest` : ''}</span></div><div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-card"><div class="h-full rounded-full bg-mint" style="width:${Math.round(week.completed / 7 * 100)}%"></div></div>${week.skipped ? `<span class="mt-1 block text-[10px] text-muted">${week.skipped} skipped day${week.skipped === 1 ? '' : 's'}</span>` : ''}</button>`).join('')}</div>
            </div>
            <div class="soft-card p-5 lg:col-span-7 space-y-3">
              <div class="flex items-center justify-between">              <div><h2 class="font-display font-bold text-sm text-ink">Scale Weight & EWMA Trend</h2><p class="text-xs text-muted">Daily weigh-in dots with a smoothed trend · goal ${t.targetWeight} kg</p></div><button id="btn-go-bio" class="text-xs font-semibold text-brand hover:underline">Weight details →</button></div>
              <div class="h-48"><canvas id="chart-overview-weight"></canvas></div>
            </div>
          </div>

          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div><h2 class="font-display font-bold text-sm text-ink">7-Day Muscle & Category Intelligence</h2><p class="text-xs text-muted">Auto-classified from your daily logged exercises</p></div>
              <div class="flex items-center gap-1 bg-subtle p-1 rounded-xl border border-line text-xs">
                <button data-mm="sets" class="px-2.5 py-1 rounded-lg font-medium ${state.muscleMetric === 'sets' ? 'bg-card text-ink shadow-sm' : 'text-muted'}">Sets</button>
                <button data-mm="volume" class="px-2.5 py-1 rounded-lg font-medium ${state.muscleMetric === 'volume' ? 'bg-card text-ink shadow-sm' : 'text-muted'}">External Volume (kg)</button>
              </div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div class="lg:col-span-7 h-52"><canvas id="chart-muscle-7d"></canvas></div>
              <div class="lg:col-span-5 space-y-3">
                <div class="text-xs font-semibold text-muted uppercase tracking-wider">7-Day Muscle Frequency</div>
                <div class="flex flex-wrap gap-1.5">${Object.keys(byMuscle).length ? Object.entries(byMuscle).sort((a, b) => b[1].sets - a[1].sets).map(([m, v]) => `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-subtle border border-line text-xs font-medium"><span class="w-2 h-2 rounded-full" style="background:${MUSCLE_COLORS[m] || '#64748B'}"></span><span class="text-ink">${m}</span><span class="font-mono text-muted">${v.sessions}× · ${v.sets}s</span></span>`).join('') : '<span class="text-xs text-muted">Log completed workouts to see muscle coverage.</span>'}</div>
                <div class="text-xs font-semibold text-muted uppercase tracking-wider pt-2">Category Split (Sets)</div>
                <div class="flex flex-wrap gap-1.5">${Object.keys(byCat).length ? Object.entries(byCat).map(([c, n]) => `<span class="px-2.5 py-1 rounded-lg bg-subtle border border-line text-[11px] font-mono text-ink">${c}: ${n}</span>`).join('') : '<span class="text-xs text-muted">No sets logged in last 7 days.</span>'}</div>
              </div>
            </div>
          </div>

          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div><h2 class="font-display font-bold text-base text-ink">Weekly Progress Assessment</h2><p class="text-xs text-muted font-mono">${debrief.startKey} → ${debrief.endKey} · [${debrief.loggedDays}/7 Active Days]</p></div>
              <div class="flex items-center gap-1.5">
                <button id="btn-debrief-prev" class="px-2.5 py-1.5 rounded-xl bg-subtle border border-line text-xs font-medium text-muted hover:text-ink">← Prev 7D</button>
                <button id="btn-debrief-next" class="px-2.5 py-1.5 rounded-xl bg-subtle border border-line text-xs font-medium text-muted hover:text-ink ${state.debriefOffset === 0 ? 'opacity-40 pointer-events-none' : ''}">Next 7D →</button>
              </div>
            </div>
            ${debrief.adaptive ? `<div class="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-skyc/10 border border-skyc/20"><div class="text-xs"><div class="font-semibold text-skyc">Coaching Check-In Available</div><p class="text-ink mt-0.5">${esc(debrief.adaptive.reason)}</p></div><button data-open-weekly-checkin type="button" class="px-3.5 py-2 rounded-xl bg-skyc text-white text-xs font-semibold hover:opacity-90 transition shrink-0">Review Check-In</button></div>` : ''}
            <div class="space-y-2.5">${debrief.bullets.map((b) => `<div class="flex items-start gap-3 p-3 rounded-xl bg-subtle border border-line text-xs"><span class="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold shrink-0 mt-0.5 ${tagBadge(b.tag)}">${b.tag}</span><div><div class="font-semibold text-ink">${esc(b.title)}</div><p class="text-muted mt-0.5 leading-relaxed">${esc(b.text)}</p></div></div>`).join('')}</div>
          </div>
        `;

        const saveVitals = async (patch) => { const log = getDayLog(dk); log.vitals = { ...log.vitals, ...patch }; await persistDoc('dailyLogs', dk, log); renderView(); };
        document.querySelectorAll('[data-bottle]').forEach((b) => b.addEventListener('click', () => saveVitals({ waterMl: Number(b.dataset.bottle) * s.waterBottleMl })));
        document.getElementById('btn-water-add-b')?.addEventListener('click', () => saveVitals({ waterMl: (d.vitals.waterMl || 0) + s.waterBottleMl }));
        document.getElementById('btn-water-add-s')?.addEventListener('click', () => saveVitals({ waterMl: (d.vitals.waterMl || 0) + 250 }));
        document.getElementById('btn-water-sub')?.addEventListener('click', () => saveVitals({ waterMl: Math.max(0, (d.vitals.waterMl || 0) - 250) }));
        document.getElementById('inp-steps')?.addEventListener('change', (e) => saveVitals({ steps: Math.max(0, Number(e.target.value) || 0) }));
        document.querySelectorAll('[data-add-steps]').forEach((b) => b.addEventListener('click', () => saveVitals({ steps: (d.vitals.steps || 0) + Number(b.dataset.addSteps) })));
        document.getElementById('inp-sleep')?.addEventListener('change', (e) => saveVitals({ sleepHrs: Math.max(0, Math.min(16, Number(e.target.value) || 0)) }));
        document.getElementById('btn-sleep-dec')?.addEventListener('click', () => saveVitals({ sleepHrs: Math.max(0, Number(((d.vitals.sleepHrs || 0) - 0.5).toFixed(1))) }));
        document.getElementById('btn-sleep-inc')?.addEventListener('click', () => saveVitals({ sleepHrs: Math.min(16, Number(((d.vitals.sleepHrs || 0) + 0.5).toFixed(1))) }));
        document.querySelectorAll('[data-set-sleep]').forEach((b) => b.addEventListener('click', () => saveVitals({ sleepHrs: Number(b.dataset.setSleep) })));
        document.querySelectorAll('[data-comp-range]').forEach((b) => b.addEventListener('click', () => { state.complianceRange = Number(b.dataset.compRange); renderView(); }));
        document.querySelectorAll('[data-mm]').forEach((b) => b.addEventListener('click', () => { state.muscleMetric = b.dataset.mm; renderView(); }));
        document.getElementById('overview-consumed')?.addEventListener('click', () => { state.nutritionMode = 'consumed'; renderView(); });
        document.getElementById('overview-remaining')?.addEventListener('click', () => { state.nutritionMode = 'remaining'; renderView(); });
        document.querySelectorAll('[data-open-weekly-checkin]').forEach((button) => button.addEventListener('click', () => App.openWeeklyCheckinModal(dk)));
        document.querySelectorAll('[data-jump]').forEach((button) => button.addEventListener('click', () => { state.selectedDate = button.dataset.jump; syncDateInput(); renderView(); }));
        document.getElementById('btn-go-bio')?.addEventListener('click', () => { state.view = 'biometrics'; renderView(); });
        document.getElementById('btn-debrief-prev')?.addEventListener('click', () => { state.debriefOffset--; renderView(); });
        document.getElementById('btn-debrief-next')?.addEventListener('click', () => { state.debriefOffset = Math.min(0, state.debriefOffset + 1); renderView(); });
        const gridColor = isDark() ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)', tickColor = isDark() ? '#94A3B8' : '#64748B';
        const cKeys = Array.from({ length: state.complianceRange }, (_, i) => shiftDateKey(dk, -(state.complianceRange - 1 - i)));
        const cVals = cKeys.map((k) => App.getDailyCompliance(k));
        charts.comp = new Chart(document.getElementById('chart-compliance'), {
          type: 'bar',
          data: { labels: cKeys.map((k) => k.slice(5)), datasets: [{ data: cVals.map((v) => v.pct), backgroundColor: cVals.map((v) => v.tier === 'green' ? '#10B981' : v.tier === 'orange' ? '#F59E0B' : '#F43F5E'), borderRadius: 6, maxBarThickness: 22 }] },
          options: { responsive: true, maintainAspectRatio: false, onClick: (_, els) => { if (els.length) { state.selectedDate = cKeys[els[0].index]; syncDateInput(); renderView(); } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.parsed.y}% requirements fulfilled` } } }, scales: { y: { min: 0, max: 100, grid: { color: gridColor }, ticks: { color: tickColor, callback: (v) => v + '%' } }, x: { grid: { display: false }, ticks: { color: tickColor, maxTicksLimit: 10 } } } },
        });

        const weightEntries = App.getWeightTrendSeries().filter((point) => point.dateKey <= dk).slice(-16);
        const wKeys = weightEntries.map((point) => point.dateKey);
        charts.ow = new Chart(document.getElementById('chart-overview-weight'), {
          type: 'line',
          data: { labels: wKeys.length ? wKeys.map((k) => k.slice(5)) : ['Start'], datasets: [
            { label: 'Scale Weight (kg)', data: weightEntries.length ? weightEntries.map((point) => point.weight) : [s.startWeight], borderColor: '#0EA5E9', backgroundColor: '#0EA5E9', showLine: false, pointRadius: 4, pointHoverRadius: 6 },
            { label: 'EWMA Trend (kg)', data: weightEntries.length ? weightEntries.map((point) => point.trend) : [s.startWeight], borderColor: '#8B5CF6', backgroundColor: 'rgba(139,92,246,0.08)', fill: true, tension: 0.35, pointRadius: 0 },
            { label: 'Target', data: (wKeys.length ? wKeys : ['Start']).map(() => t.targetWeight), borderColor: '#10B981', borderDash: [5, 5], pointRadius: 0 },
          ] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tickColor, boxWidth: 10 } } }, scales: { y: { grid: { color: gridColor }, ticks: { color: tickColor } }, x: { grid: { display: false }, ticks: { color: tickColor } } } },
        });

        const mEntries = Object.entries(byMuscle).sort((a, b) => b[1][state.muscleMetric] - a[1][state.muscleMetric]);
        charts.m7 = new Chart(document.getElementById('chart-muscle-7d'), {
          type: 'bar',
          data: { labels: mEntries.length ? mEntries.map(([m]) => m) : ['No Data'], datasets: [{ data: mEntries.length ? mEntries.map(([, v]) => v[state.muscleMetric]) : [0], backgroundColor: mEntries.length ? mEntries.map(([m]) => MUSCLE_COLORS[m] || '#64748B') : ['#CBD5E1'], borderRadius: 6, barThickness: 18 }] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: gridColor }, ticks: { color: tickColor } }, y: { grid: { display: false }, ticks: { color: tickColor } } } },
        });
      };
    }
