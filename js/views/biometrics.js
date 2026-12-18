export default function registerBiometrics(App) {
      App.renderBiometrics = (main) => {
        const { state, charts, shiftDateKey, persistDoc, removeDoc, showToast, renderView, isDark, DAYS_OF_WEEK, MUSCLE_COLORS } = App;
        const dk = state.selectedDate, s = state.settings, targets = App.calcAutoTargets(s, state.selectedDate), wi = App.getWeeklyWeighInStatus();
        const targetWeight = targets.targetWeight;
        const sortedW = Object.keys(state.weights).sort().reverse();
        const latestWeight = App.getLatestWeight();
        const latestWeightDate = sortedW[0] || 'No weigh-in';
        const previousWeight = sortedW[1] ? Number(state.weights[sortedW[1]].weight) : null;
        const weeklyChange = previousWeight === null ? null : Number((latestWeight - previousWeight).toFixed(1));
        const bmi = App.calcBMI(latestWeight);
        const bmiSource = sortedW.length ? 'Latest weigh-in · screening estimate' : 'Start weight · screening estimate';
        const weightTrend = App.getWeightTrendSeries().filter((point) => point.dateKey <= dk).slice(-90);
        const projectedGoal = App.getProjectedGoalDate(dk);
        const expenditure = App.calculateAdaptiveTDEE(dk);
        const expenditureKeys = Array.from({ length: 28 }, (_, index) => shiftDateKey(dk, -(27 - index)));
        const expenditureValues = expenditureKeys.map((dateKey) => App.calculateAdaptiveTDEE(dateKey).calories);
        main.innerHTML = `
          <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3" aria-label="Weight and BMI summary">
            <div class="soft-card p-4"><div class="text-[10px] font-semibold uppercase tracking-wider text-muted">Latest Weight</div><div class="mt-1 font-mono text-xl font-bold text-ink" data-weight-kpi="latest">${latestWeight.toFixed(1)} kg</div><div class="text-[10px] text-muted">${latestWeightDate}</div></div>
            <div class="soft-card p-4"><div class="text-[10px] font-semibold uppercase tracking-wider text-muted">Target Weight</div><div class="mt-1 font-mono text-xl font-bold text-ink" data-weight-kpi="target">${Number(targetWeight).toFixed(1)} kg</div><div class="text-[10px] text-muted">Goal</div></div>
            <div class="soft-card p-4"><div class="text-[10px] font-semibold uppercase tracking-wider text-muted">To Target</div><div class="mt-1 font-mono text-xl font-bold text-ink" data-weight-kpi="to-target">${Math.abs(latestWeight - targetWeight).toFixed(1)} kg</div><div class="text-[10px] text-muted">${latestWeight >= targetWeight ? 'remaining' : 'below target'}</div></div>
            <div class="soft-card p-4"><div class="text-[10px] font-semibold uppercase tracking-wider text-muted">Change</div><div class="mt-1 font-mono text-xl font-bold text-ink" data-weight-kpi="change">${weeklyChange === null ? '—' : `${weeklyChange > 0 ? '+' : ''}${weeklyChange.toFixed(1)} kg`}</div><div class="text-[10px] text-muted">vs previous entry</div></div>
            <div class="soft-card p-4"><div class="text-[10px] font-semibold uppercase tracking-wider text-muted">BMI</div><div class="mt-1 font-mono text-xl font-bold text-ink" data-weight-kpi="bmi">${bmi === null ? '—' : `${bmi.toFixed(1)} kg/m2`}</div><div class="text-[10px] text-muted">${bmi === null ? 'Set height in Settings' : bmiSource}</div></div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section class="soft-card p-5 space-y-3 lg:col-span-8">
              <div>
                <h2 class="font-display font-bold text-base text-ink">Scale Weight & EWMA Trend</h2>
                <p class="text-xs text-muted">Each dot is a recorded weigh-in; the smoothed line reduces day-to-day noise.</p>
              </div>
              <div class="h-64"><canvas id="chart-weight-trend" aria-label="Scale weight and EWMA trend chart"></canvas></div>
            </section>
            <section class="soft-card p-5 space-y-3 lg:col-span-4">
              <div class="text-[10px] font-semibold uppercase tracking-wide text-muted">Projected Goal Date</div>
              <div class="font-display text-2xl font-extrabold text-ink">${projectedGoal ? projectedGoal.dateKey : 'Building your trend'}</div>
              <p class="text-xs leading-relaxed text-muted">${projectedGoal ? `Based on the recent EWMA rate of ${projectedGoal.weeklyChange > 0 ? '+' : ''}${projectedGoal.weeklyChange.toFixed(2)} kg/week. This is an estimate, not a deadline.` : 'Log regular weigh-ins across at least a couple of weeks to see a trend-based estimate.'}</p>
              <button type="button" data-open-weekly-checkin class="rounded-xl bg-skyc px-3 py-2 text-xs font-semibold text-white">Weekly Check-In</button>
            </section>
          </div>

          <section class="soft-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div><h2 class="font-display font-bold text-base text-ink">Dynamic Expenditure</h2><p class="text-xs text-muted">Rolling estimate from logged intake and weight trend, with Mifflin–St Jeor baseline until enough data is available.</p></div>
              <span class="rounded-full bg-skyc/10 px-3 py-1 text-xs font-semibold text-skyc">${expenditure.calories ? `${expenditure.calories.toLocaleString()} kcal/day · ${expenditure.method === 'adaptive' ? 'Adaptive' : 'Baseline'}` : 'Profile data needed'}</span>
            </div>
            <div class="h-56"><canvas id="chart-expenditure" aria-label="Estimated daily energy expenditure chart"></canvas></div>
            <p class="text-[10px] text-muted">Steps and workout burn remain separate estimates and are not added back to your nutrition target.</p>
          </section>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="soft-card p-5 lg:col-span-6 space-y-4">
              <div class="flex items-center justify-between">
                <div><h2 class="font-display font-bold text-base text-ink">Weekly Weigh-In</h2><p class="text-xs text-muted">Measure once per week on your preferred check-in day</p></div>
                <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${wi.logged ? 'bg-mint/15 text-mint' : 'bg-amberc/15 text-amberc'}">${wi.logged ? 'Done This Week' : wi.isDueToday ? 'Due Today' : `Next: ${wi.dayName}`}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label class="text-[11px] text-muted block mb-1">Weigh-In Day</label><select id="bio-dow" class="field-input w-full px-3 py-2 text-xs font-semibold">${DAYS_OF_WEEK.map((d, i) => `<option value="${i}" ${Number(s.weighInDay ?? 0) === i ? 'selected' : ''}>Every ${d}</option>`).join('')}</select></div>
                <div><label class="text-[11px] text-muted block mb-1">Date</label><input id="bio-date" type="date" value="${dk}" class="field-input w-full px-3 py-2 font-mono text-xs" /></div>
                <div><label class="text-[11px] text-muted block mb-1">Weight (kg)</label><input id="bio-weight" type="number" step="0.1" min="25" max="300" value="${state.weights[dk]?.weight ?? App.getLatestWeight()}" class="field-input w-full px-3 py-2 font-mono text-xs font-semibold" /></div>
              </div>
              <button id="btn-log-weight" class="w-full py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:opacity-90 transition">Save Weekly Weigh-In</button>
            </div>

            <div class="soft-card p-5 lg:col-span-6 space-y-3">
              <h3 class="font-display font-bold text-sm text-ink">Weigh-In History</h3>
              <div class="max-h-48 overflow-y-auto divide-y divide-line text-xs">
                ${sortedW.length ? sortedW.map((k, idx) => {
                  const prevK = sortedW[idx + 1], diff = prevK ? (state.weights[k].weight - state.weights[prevK].weight).toFixed(1) : null;
                  return `<div class="py-2.5 flex items-center justify-between"><div class="flex items-center gap-3"><span class="font-mono text-muted">${k}</span><strong class="font-mono text-sm text-ink">${Number(state.weights[k].weight).toFixed(1)} kg</strong>${diff !== null ? `<span class="font-mono text-[11px] ${Number(diff) <= 0 ? 'text-mint' : 'text-amberc'}">${Number(diff) > 0 ? '+' : ''}${diff} kg</span>` : ''}</div><button data-del-w="${k}" class="text-muted hover:text-brand">Remove</button></div>`;
                }).join('') : '<p class="text-muted py-6 text-center">No weigh-ins logged yet.</p>'}
              </div>
            </div>
          </div>

          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div><h3 class="font-display font-bold text-sm text-ink">Long-Term Volume by Muscle Group</h3><p class="text-xs text-muted">Weekly training volume progression across auto-detected muscles</p></div>
              <div class="flex gap-1 bg-subtle p-1 rounded-xl border border-line text-xs">${[[30, '30D'], [90, '90D'], [365, 'ALL']].map(([v, l]) => `<button data-bv-range="${v}" class="px-2.5 py-1 rounded-lg font-mono font-semibold ${state.bioVolumeRange === v ? 'bg-card text-ink shadow-sm' : 'text-muted'}">${l}</button>`).join('')}</div>
            </div>
            <div class="h-60"><canvas id="chart-bio-muscle-vol"></canvas></div>
          </div>

          <div class="soft-card p-5 space-y-3">
            <h3 class="font-display font-bold text-sm text-ink">14-Day Calorie Adherence</h3>
            <div class="h-48"><canvas id="chart-bio-cal"></canvas></div>
          </div>
        `;

        document.getElementById('bio-dow')?.addEventListener('change', async (e) => { state.settings.weighInDay = Number(e.target.value); await persistDoc('settings', 'main', state.settings); showToast(`Weekly weigh-in set to ${DAYS_OF_WEEK[state.settings.weighInDay]}`, 'ok'); renderView(); });
        document.getElementById('btn-log-weight')?.addEventListener('click', async () => {
          const d = document.getElementById('bio-date').value, w = Number(document.getElementById('bio-weight').value);
          if (!d || !w) return showToast('Enter a valid date and weight', 'err');
          state.weights[d] = { date: d, weight: Number(w.toFixed(1)) }; await persistDoc('weights', d, state.weights[d]);
          showToast(`Logged ${w.toFixed(1)} kg on ${d}`, 'ok'); renderView();
        });
        document.querySelectorAll('[data-del-w]').forEach((b) => b.addEventListener('click', async () => { delete state.weights[b.dataset.delW]; await removeDoc('weights', b.dataset.delW); renderView(); }));
        document.querySelectorAll('[data-bv-range]').forEach((b) => b.addEventListener('click', () => { state.bioVolumeRange = Number(b.dataset.bvRange); renderView(); }));
        document.querySelectorAll('[data-open-weekly-checkin]').forEach((button) => button.addEventListener('click', () => App.openWeeklyCheckinModal(dk)));

        const gridColor = isDark() ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)', tickColor = isDark() ? '#94A3B8' : '#64748B';
        const weightLabels = weightTrend.length ? weightTrend.map((point) => point.dateKey.slice(5)) : [dk.slice(5)];
        charts.weightTrend = new Chart(document.getElementById('chart-weight-trend'), {
          type: 'line',
          data: { labels: weightLabels, datasets: [
            { label: 'Scale Weight (kg)', data: weightTrend.length ? weightTrend.map((point) => point.weight) : [latestWeight], borderColor: '#0EA5E9', backgroundColor: '#0EA5E9', showLine: false, pointRadius: 4, pointHoverRadius: 6 },
            { label: 'EWMA Trend (kg)', data: weightTrend.length ? weightTrend.map((point) => point.trend) : [latestWeight], borderColor: '#8B5CF6', backgroundColor: 'rgba(139,92,246,0.08)', fill: true, tension: 0.35, pointRadius: 0 },
            { label: 'Target (kg)', data: weightLabels.map(() => targetWeight), borderColor: '#10B981', borderDash: [5, 5], pointRadius: 0 },
          ] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tickColor, boxWidth: 10 } } }, scales: { y: { grid: { color: gridColor }, ticks: { color: tickColor } }, x: { grid: { display: false }, ticks: { color: tickColor, maxTicksLimit: 12 } } } },
        });
        charts.expenditure = new Chart(document.getElementById('chart-expenditure'), {
          type: 'line',
          data: { labels: expenditureKeys.map((dateKey) => dateKey.slice(5)), datasets: [{ label: 'Estimated expenditure (kcal/day)', data: expenditureValues, borderColor: '#14B8A6', backgroundColor: 'rgba(20,184,166,0.1)', fill: true, tension: 0.3, pointRadius: 0, spanGaps: false }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tickColor, boxWidth: 10 } } }, scales: { y: { beginAtZero: false, grid: { color: gridColor }, ticks: { color: tickColor } }, x: { grid: { display: false }, ticks: { color: tickColor, maxTicksLimit: 10 } } } },
        });
        const weeksCount = Math.min(12, Math.max(4, Math.ceil(state.bioVolumeRange / 7))), weekLabels = [], activeMuscles = new Set(), weekBuckets = [];
        for (let w = weeksCount - 1; w >= 0; w--) {
          const endK = shiftDateKey(dk, -w * 7); weekLabels.push('W/' + shiftDateKey(endK, -6).slice(5));
          const { byMuscle } = App.getRollingMuscleStats(endK, 7); Object.keys(byMuscle).forEach((m) => activeMuscles.add(m)); weekBuckets.push(byMuscle);
        }
        const mList = Array.from(activeMuscles);
        charts.bmv = new Chart(document.getElementById('chart-bio-muscle-vol'), {
          type: 'bar',
          data: { labels: weekLabels, datasets: mList.length ? mList.map((m) => ({ label: m, data: weekBuckets.map((b) => b[m]?.volume || 0), backgroundColor: MUSCLE_COLORS[m] || '#64748B', borderRadius: 4 })) : [{ label: 'Volume', data: weekLabels.map(() => 0), backgroundColor: '#CBD5E1' }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tickColor, boxWidth: 10 } } }, scales: { x: { stacked: true, grid: { display: false }, ticks: { color: tickColor } }, y: { stacked: true, grid: { color: gridColor }, ticks: { color: tickColor } } } },
        });
        const calKeys = Array.from({ length: 14 }, (_, i) => shiftDateKey(dk, -(13 - i)));
        charts.bc = new Chart(document.getElementById('chart-bio-cal'), {
          type: 'bar',
          data: { labels: calKeys.map((k) => k.slice(5)), datasets: [{ label: 'Consumed', data: calKeys.map((k) => App.getDaySummary(k).macros.calories), backgroundColor: '#0EA5E9', borderRadius: 5 }, { label: 'Target', type: 'line', data: calKeys.map((k) => App.calcAutoTargets(s, k).calories), borderColor: '#14B8A6', borderDash: [5, 5], pointRadius: 0 }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tickColor, boxWidth: 10 } } }, scales: { y: { grid: { color: gridColor }, ticks: { color: tickColor } }, x: { grid: { display: false }, ticks: { color: tickColor } } } },
        });
      };
    }
