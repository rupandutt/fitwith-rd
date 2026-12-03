export default function registerAnalytics(App) {
      const epley1RM = (w, r) => (w > 0 && r > 0 ? Math.round(w * (1 + r / 30)) : 0);

      const getPriorBests = (dateKey) => {
        const bests = {};
        Object.entries(App.state.dailyLogs).forEach(([dk, log]) => {
          if (dk >= dateKey || log.gym?.status !== 'completed') return;
          (log.gym.exercises || []).forEach((ex) => {
            const k = (ex.name || '').trim().toLowerCase(); if (!k) return;
            bests[k] ||= { maxWeight: 0, max1RM: 0, lastDate: '', lastSummary: '' };
            let mw = 0, m1 = 0;
            (ex.sets || []).forEach((s) => {
              const w = Number(s.weight) || 0, r = Number(s.reps) || 0;
              if (w > mw) mw = w;
              const rm = epley1RM(w, r); if (rm > m1) m1 = rm;
            });
            if (mw > bests[k].maxWeight) bests[k].maxWeight = mw;
            if (m1 > bests[k].max1RM) bests[k].max1RM = m1;
            if (dk > bests[k].lastDate) {
              bests[k].lastDate = dk;
              bests[k].lastSummary = (ex.sets || []).map((s) => `${s.weight}kg×${s.reps}`).join(', ');
            }
          });
        });
        return bests;
      };

      const evalExercisePR = (ex, priorMap) => {
        const k = (ex.name || '').trim().toLowerCase(), prev = priorMap[k];
        if (!prev || (!prev.maxWeight && !prev.max1RM)) return { isPR: false, label: '', prSetIdxs: new Set(), prev };
        let bestW = 0, best1RM = 0; const prSetIdxs = new Set();
        (ex.sets || []).forEach((s, i) => {
          const w = Number(s.weight) || 0, r = Number(s.reps) || 0, rm = epley1RM(w, r);
          if ((w > prev.maxWeight && w > 0) || (rm > prev.max1RM && rm > 0)) prSetIdxs.add(i);
          if (w > bestW) bestW = w; if (rm > best1RM) best1RM = rm;
        });
        const hitW = bestW > prev.maxWeight && bestW > 0, hit1RM = best1RM > prev.max1RM && best1RM > 0;
        const label = hitW && hit1RM ? `${bestW}kg & ${best1RM}kg 1RM` : hitW ? `${bestW}kg Max` : hit1RM ? `${best1RM}kg 1RM` : '';
        return { isPR: hitW || hit1RM, label, prSetIdxs, prev };
      };

      const getDaySummary = (dateKey) => {
        const log = App.getDayLog(dateKey);
        const macros = log.meals.reduce((a, m) => ({
          calories: a.calories + (Number(m.calories) || 0), protein: a.protein + (Number(m.protein) || 0),
          carbs: a.carbs + (Number(m.carbs) || 0), fat: a.fat + (Number(m.fat) || 0),
        }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
        let sets = 0, volume = 0, burn = 0, exDur = 0;
        log.gym.exercises.forEach((ex) => {
          App.ensureExerciseDefaults(ex);
          sets += (ex.sets || []).length;
          const mode = App.getExerciseLoadMode(ex);
          if (mode === 'external' || mode === 'bodyweight') {
            volume += (ex.sets || []).reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);
          }
          burn += Number(ex.caloriesBurned) || 0; exDur += Number(ex.duration) || 0;
        });
        return { macros, sets, volume: Math.round(volume), burn: Math.round(burn), duration: Number(log.gym.duration) || exDur, status: log.gym.status || 'unlogged', vitals: log.vitals };
      };

      const getDailyCompliance = (dateKey) => {
        const s = App.state.settings, t = App.calcAutoTargets(), d = getDaySummary(dateKey);
        const checks = [];
        const calDiff = Math.abs(d.macros.calories - t.calories) / Math.max(1, t.calories);
        checks.push({ label: 'Calories', ok: d.macros.calories > 0 && calDiff <= 0.12, val: `${d.macros.calories}/${t.calories}` });
        checks.push({ label: 'Protein', ok: d.macros.protein >= t.protein * 0.85, val: `${d.macros.protein}/${t.protein}g` });
        checks.push({ label: 'Gym / Rest', ok: d.status === 'completed' || d.status === 'rest', val: d.status });
        if (s.modules.water) checks.push({ label: 'Hydration', ok: (d.vitals.waterMl || 0) >= s.waterBottleMl * s.waterGoalBottles * 0.85, val: `${(d.vitals.waterMl / 1000).toFixed(1)}L` });
        if (s.modules.steps) checks.push({ label: 'Steps', ok: (d.vitals.steps || 0) >= s.stepsGoal * 0.85, val: `${d.vitals.steps || 0}` });
        if (s.modules.sleep) checks.push({ label: 'Sleep', ok: (d.vitals.sleepHrs || 0) >= s.sleepGoal * 0.88, val: `${d.vitals.sleepHrs || 0}h` });
        const passed = checks.filter((c) => c.ok).length;
        const pct = Math.round((passed / Math.max(1, checks.length)) * 100);
        return { pct, tier: pct >= 80 ? 'green' : pct >= 50 ? 'orange' : 'red', passed, total: checks.length, checks };
      };

      const getGymStreak = () => {
        let streak = 0, cursor = App.formatDateKey();
        for (let i = 0; i < 180; i++) {
          const st = App.state.dailyLogs[cursor]?.gym?.status;
          if (st === 'completed' || st === 'rest') streak++; else if (i > 0) break;
          cursor = App.shiftDateKey(cursor, -1);
        }
        return streak;
      };

      const getRollingMuscleStats = (endKey, days = 7) => {
        const byMuscle = {}, byCat = {};
        for (let i = 0; i < days; i++) {
          const dk = App.shiftDateKey(endKey, -i), log = App.state.dailyLogs[dk];
          if (!log || log.gym?.status !== 'completed') continue;
          const seen = new Set();
          (log.gym.exercises || []).forEach((ex) => {
            App.ensureExerciseDefaults(ex);
            const m = ex.muscleGroup, c = ex.category;
            byMuscle[m] ||= { sets: 0, volume: 0, sessions: 0, burn: 0 };
            byMuscle[m].sets += (ex.sets || []).length;
            const mode = App.getExerciseLoadMode(ex);
            if (mode === 'external' || mode === 'bodyweight') {
              byMuscle[m].volume += Math.round((ex.sets || []).reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0));
            }
            byMuscle[m].burn += Number(ex.caloriesBurned) || 0;
            if (!seen.has(m)) { byMuscle[m].sessions++; seen.add(m); }
            byCat[c] = (byCat[c] || 0) + (ex.sets || []).length;
          });
        }
        return { byMuscle, byCat };
      };

      const getWeeklyWeighInStatus = () => {
        const targetDow = Number(App.state.settings.weighInDay ?? 0);
        const today = App.parseDateKey(App.formatDateKey());
        const diff = (today.getDay() - targetDow + 7) % 7;
        const weekStart = new Date(today); weekStart.setDate(today.getDate() - diff);
        const nextDue = new Date(weekStart); nextDue.setDate(weekStart.getDate() + 7);
        const startKey = App.formatDateKey(weekStart);
        const loggedThisWeek = Object.keys(App.state.weights).filter((k) => k >= startKey).sort();
        return {
          dayName: App.DAYS_OF_WEEK[targetDow], logged: loggedThisWeek.length > 0,
          latestKey: loggedThisWeek[loggedThisWeek.length - 1] || null,
          latestWeight: loggedThisWeek.length ? App.state.weights[loggedThisWeek[loggedThisWeek.length - 1]].weight : null,
          nextDueKey: App.formatDateKey(nextDue),
          isDueToday: today.getDay() === targetDow && !App.state.weights[App.formatDateKey(today)],
        };
      };

      const computeWeeklyDebrief = (endDateKey) => {
        const targets = App.calcAutoTargets(), s = App.state.settings;
        const slice = (endK) => {
          let calSum = 0, calDays = 0, proSum = 0, gymDone = 0, gymRest = 0, vol = 0, burn = 0, sleepSum = 0, sleepDays = 0, stepsSum = 0, stepsDays = 0, waterHits = 0, prs = [];
          const weights = [];
          for (let i = 0; i < 7; i++) {
            const dk = App.shiftDateKey(endK, -i), d = getDaySummary(dk);
            if (d.macros.calories > 0) { calSum += d.macros.calories; proSum += d.macros.protein; calDays++; }
            if (d.status === 'completed') {
              gymDone++; vol += d.volume; burn += d.burn;
              const prior = getPriorBests(dk);
              (App.state.dailyLogs[dk]?.gym?.exercises || []).forEach((ex) => { const pr = evalExercisePR(ex, prior); if (pr.isPR) prs.push(`${ex.name} (${pr.label})`); });
            } else if (d.status === 'rest') gymRest++;
            if (d.vitals.sleepHrs > 0) { sleepSum += d.vitals.sleepHrs; sleepDays++; }
            if (d.vitals.steps > 0) { stepsSum += d.vitals.steps; stepsDays++; }
            if ((d.vitals.waterMl || 0) >= s.waterBottleMl * s.waterGoalBottles * 0.85) waterHits++;
            if (App.state.weights[dk]) weights.push(Number(App.state.weights[dk].weight));
          }
          return {
            calDays, avgCal: calDays ? Math.round(calSum / calDays) : 0, avgPro: calDays ? Math.round(proSum / calDays) : 0,
            gymDone, gymRest, vol, burn, avgBurn: gymDone ? Math.round(burn / gymDone) : 0,
            avgSleep: sleepDays ? Number((sleepSum / sleepDays).toFixed(1)) : 0, avgSteps: stepsDays ? Math.round(stepsSum / stepsDays) : 0,
            waterHits, prs, avgWeight: weights.length ? Number((weights.reduce((a, b) => a + b, 0) / weights.length).toFixed(1)) : null,
          };
        };

        const cur = slice(endDateKey), prev = slice(App.shiftDateKey(endDateKey, -7)), bullets = [];
        let adaptive = null;
        if (cur.avgWeight !== null) {
          const delta = prev.avgWeight !== null ? Number((cur.avgWeight - prev.avgWeight).toFixed(2)) : null;
          let tag = 'ON_TRACK';
          if (delta !== null) {
            if (targets.phase === 'CUT') {
              tag = delta <= -0.25 ? 'OPTIMAL' : delta <= 0 ? 'WATCH' : 'ACTION';
              if (delta > -0.15 && cur.calDays >= 4) adaptive = { deltaKcal: -150, reason: `2-week cut trend stalled (${delta >= 0 ? '+' : ''}${delta} kg). Lowering daily target by 150 kcal will restart fat loss.` };
            } else if (targets.phase === 'BULK') {
              tag = delta >= 0.15 && delta <= 0.5 ? 'OPTIMAL' : delta > 0.5 ? 'WATCH' : 'ACTION';
              if (delta < 0.1 && cur.calDays >= 4) adaptive = { deltaKcal: 150, reason: `2-week lean bulk stalled (${delta >= 0 ? '+' : ''}${delta} kg). Adding 150 kcal supports steady lean gain.` };
            } else tag = Math.abs(delta) <= 0.25 ? 'OPTIMAL' : 'WATCH';
          }
          bullets.push({ tag, title: 'Weekly Weigh-In Trajectory', text: `Weekly average ${cur.avgWeight} kg${delta !== null ? ` (${delta >= 0 ? '+' : ''}${delta} kg vs prior week)` : ''} · Target ${targets.targetWeight} kg (${targets.phase}).` });
        } else {
          bullets.push({ tag: 'WATCH', title: 'Weekly Weigh-In Missing', text: `No weigh-in logged this week. Scheduled check-in day: ${App.DAYS_OF_WEEK[s.weighInDay ?? 0]}.` });
        }
        const calPct = cur.calDays ? Math.round((cur.avgCal / targets.calories) * 100) : 0;
        bullets.push({ tag: cur.calDays >= 5 && calPct >= 88 && calPct <= 112 ? 'OPTIMAL' : cur.calDays >= 3 ? 'ON_TRACK' : 'ACTION', title: 'Nutrition & Auto-Macros', text: cur.calDays ? `Avg ${cur.avgCal} kcal (${calPct}% of ${targets.calories}) & ${cur.avgPro}g protein across ${cur.calDays}/7 logged days.` : 'No meals logged in this 7-day cycle.' });
        const volDelta = prev.vol > 0 ? Math.round(((cur.vol - prev.vol) / prev.vol) * 100) : null;
        bullets.push({ tag: cur.gymDone >= 4 ? 'OPTIMAL' : cur.gymDone >= 2 ? 'ON_TRACK' : 'ACTION', title: 'Gym Volume & Telemetry Burn', text: `${cur.gymDone} sessions (${cur.gymRest} rest) · ${cur.vol.toLocaleString()} kg external volume${volDelta !== null ? ` (${volDelta >= 0 ? '+' : ''}${volDelta}% WoW)` : ''} · Burn: ${cur.burn.toLocaleString()} kcal total (~${cur.avgBurn} kcal/session, telemetry only).` });
        if (cur.prs.length) bullets.push({ tag: 'OPTIMAL', title: 'Weekly Personal Records', text: `${cur.prs.length} new PR${cur.prs.length > 1 ? 's' : ''}: ${cur.prs.slice(0, 3).join(' · ')}.` });
        const { byMuscle } = getRollingMuscleStats(endDateKey, 7);
        const trained = Object.entries(byMuscle).sort((a, b) => b[1].sets - a[1].sets);
        const missed = ['Chest', 'Back', 'Legs', 'Shoulders'].filter((m) => !byMuscle[m]);
        bullets.push({ tag: trained.length >= 4 && !missed.length ? 'OPTIMAL' : trained.length >= 2 ? 'ON_TRACK' : 'WATCH', title: 'Muscle & Category Balance (7D)', text: trained.length ? `Top focus: ${trained[0][0]} (${trained[0][1].sets} sets, ${trained[0][1].volume.toLocaleString()} kg external volume). ${missed.length ? `Under-trained: ${missed.join(', ')}.` : 'All major muscle groups covered.'}` : 'Log workouts to unlock muscle-group coverage analysis.' });
        bullets.push({ tag: cur.avgSleep >= s.sleepGoal * 0.9 && cur.waterHits >= 5 ? 'OPTIMAL' : 'ON_TRACK', title: 'Daily Vitals (Hydration, Steps & Sleep)', text: `Hydration goal met ${cur.waterHits}/7 days · Avg Steps: ${cur.avgSteps.toLocaleString()} · Avg Sleep: ${cur.avgSleep}h (goal ${s.sleepGoal}h).` });
        const directive = missed.length ? `Prioritize ${missed[0]} early next week and hit your ${App.DAYS_OF_WEEK[s.weighInDay ?? 0]} weigh-in.` : cur.avgSleep < s.sleepGoal - 0.5 ? `Protect recovery by nudging average sleep closer to ${s.sleepGoal}h.` : 'Consistency is locked in — keep progressing working weights by 2.5 kg on top sets.';
        bullets.push({ tag: 'ON_TRACK', title: 'Next-Week Directive', text: directive });
        return { startKey: App.shiftDateKey(endDateKey, -6), endKey: endDateKey, loggedDays: Math.max(cur.calDays, cur.gymDone + cur.gymRest), bullets, adaptive };
      };

      Object.assign(App, { epley1RM, getPriorBests, evalExercisePR, getDaySummary, getDailyCompliance, getGymStreak, getRollingMuscleStats, getWeeklyWeighInStatus, computeWeeklyDebrief });
    }
