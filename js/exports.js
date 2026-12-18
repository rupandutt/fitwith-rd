export default function registerExports(App) {
      const downloadBlob = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
      };
      const toCSV = (rows) => rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');

      const downloadExerciseImportTemplate = () => {
        if (typeof XLSX === 'undefined') return App.showToast('Excel engine loading...', 'err');
        const headers = ['Exercise', 'Set', 'Reps', 'Weight (kg)', 'Duration (min)'];
        const rows = [
          ['Warmup/Stretching', '', '', '', 5],
          ['Incline Chest Press', 1, 12, 35, ''],
          ['Incline Chest Press', 2, 10, 40, ''],
          ['Incline Chest Press', 3, 8, 45, ''],
          ['Incline Chest Press', 4, 6, 50, ''],
          ['Bench Tricep Dips', 1, 12, 0, ''],
          ['Bench Tricep Dips', 2, 10, 0, ''],
          ['Bench Tricep Dips', 3, 8, 0, ''],
          ['Band Assisted Pull-up', 1, 8, 25, ''],
          ['Band Assisted Pull-up', 2, 8, 20, ''],
          ['Band Assisted Pull-up', 3, 6, 15, ''],
          ['Wide Grip Dead Hang', 1, 30, 0, ''],
          ['Wide Grip Dead Hang', 2, 25, 0, ''],
          ['Wide Grip Dead Hang', 3, 20, 0, ''],
          ['Warmup/Stretching', '', '', '', 5],
        ];
        const exerciseSheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
        exerciseSheet['!cols'] = [{ wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 15 }, { wch: 18 }];
        exerciseSheet['!autofilter'] = { ref: `A1:E${rows.length + 1}` };
        const instructionsSheet = XLSX.utils.aoa_to_sheet([
          ['Field', 'How to fill it in'],
          ['Exercise', 'Required. Repeat the same exercise name on every set row; matching regular exercises are grouped automatically.'],
          ['Set', 'Regular exercises: one row per set, with a unique number from 1-15. Sets are sorted by this number.'],
          ['Reps', 'Regular exercises: repetitions for this set. For timed holds such as dead hangs, enter hold seconds instead.'],
          ['Weight (kg)', 'Regular exercises: weight for this set. For assisted exercises this is assistance weight; for bodyweight exercises it is added load. Use 0 when none.'],
          ['Duration (min)', 'Warmup/stretching/cooldown only: enter the duration. Set, Reps, and Weight may be blank. Regular exercises use 3 minutes per set.'],
          ['Repeated warmups', 'Repeated duration-only warmup names are combined into one activity and their durations are added together.'],
          ['Older warmup rows', 'Warmup names ending with a duration, such as "Warmup - 5 mins", are also accepted when the Duration column is absent.'],
          ['Different sets', 'Enter each set on its own row so reps and weight can vary. AI analyzes each unique exercise once using all its sets.'],
          ['Automatic details', 'AI detects muscle group, category, load type, and bodyweight contribution from the exercise name and set details. Duration is 3 minutes per regular exercise set; burn is calculated from the exercise, sets, reps, weight, and duration. For warmups, AI estimates details and burn from the name and supplied duration.'],
          ['Offline fallback', 'If AI is unavailable, the app uses its built-in exercise classification and ACSM-style burn estimate.'],
          ['Older templates', 'Existing files with one row per exercise and a Sets column remain supported; their Reps and Weight values are repeated for each set.'],
          ['Import behavior', 'Rows with the same exercise name create one exercise in the selected workout session.'],
        ]);
        instructionsSheet['!cols'] = [{ wch: 23 }, { wch: 105 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, exerciseSheet, 'Exercises');
        XLSX.utils.book_append_sheet(wb, instructionsSheet, 'Instructions');
        XLSX.writeFile(wb, 'FitWith_RD_Exercise_Import_Template.xlsx');
        App.showToast('Downloaded exercise import template', 'ok');
      };

      const importExcelTemplates = (ev) => {
        const file = ev.target.files?.[0]; if (!file || typeof XLSX === 'undefined') return;
        const reader = new FileReader();
        reader.onload = async (e) => {
          try {
            const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
            const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
            const grouped = {};
            json.forEach((row) => {
              const tName = String(row['Template Name'] || row.Template || '').trim();
              const exName = String(row.Exercise || row['Exercise Name'] || '').trim();
              if (!tName || !exName) return;
              const cls = App.classifyExerciseLocal(exName);
              const requestedMode = String(row['Load Type'] || '').toLowerCase();
              const loadMode = ['external', 'bodyweight', 'assisted', 'timed-hold'].includes(requestedMode)
                ? requestedMode
                : App.inferExerciseLoadMode(exName);
              const hasBwPercent = row['Bodyweight Contribution (%)'] !== undefined && row['Bodyweight Contribution (%)'] !== '';
              const bwPercent = Number(row['Bodyweight Contribution (%)']);
              grouped[tName] ||= [];
              grouped[tName].push({
                name: exName, sets: Number(row['Default Sets'] || row.Sets) || 3,
                reps: Number(row['Default Reps'] || row.Reps) || 10,
                weight: Number(row['Default Weight (kg)'] || row.Weight) || 0,
                loadMode,
                bodyweightFactor: hasBwPercent && Number.isFinite(bwPercent)
                  ? Math.max(0, Math.min(1.5, bwPercent / 100))
                  : App.defaultBodyweightFactor(exName, loadMode),
                holdSeconds: Math.max(0, Number(row['Default Hold (sec)']) || 0),
                duration: Number(row['Default Duration (min)'] || row.Duration) || 10,
                muscleGroup: App.MUSCLE_GROUPS.includes(row['Muscle Group']) ? row['Muscle Group'] : cls.muscleGroup,
                category: App.EXERCISE_CATEGORIES.includes(row['Exercise Category']) ? row['Exercise Category'] : cls.category,
              });
            });
            const names = Object.keys(grouped);
            if (!names.length) return App.showToast('No valid rows found (need Template Name & Exercise)', 'err');
            for (const name of names) {
              const existing = App.state.templates.find((t) => t.name.toLowerCase() === name.toLowerCase());
              if (existing) { existing.exercises = grouped[name]; await App.persistDoc('templates', existing.id, existing); }
              else { const nt = { id: App.uid('tpl'), name, exercises: grouped[name] }; App.state.templates.push(nt); await App.persistDoc('templates', nt.id, nt); }
            }
            App.showToast(`Imported ${names.length} workout template(s)`, 'ok'); App.renderView();
          } catch { App.showToast('Failed to parse Excel/CSV file', 'err'); }
        };
        reader.readAsArrayBuffer(file);
      };

      const exportLast7Days = (fmt) => {
        const rows = [['Date', 'Status', 'Exercise', 'Muscle Group', 'Category', 'Sets', 'Load Type', 'Set Details', 'Bodyweight Contribution (%)', 'Duration (min)', 'External Volume (kg·reps)', 'Burn (kcal)']];
        for (let i = 0; i < 7; i++) {
          const k = App.shiftDateKey(App.state.selectedDate, -i), l = App.state.dailyLogs[k]; if (!l) continue;
          (l.gym?.exercises || []).forEach((ex) => {
            App.ensureExerciseDefaults(ex);
            const mode = App.getExerciseLoadMode(ex);
            const vol = mode === 'assisted' || mode === 'timed-hold' ? 0 : Math.round(ex.sets.reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0));
            const details = ex.sets.map((s) => mode === 'timed-hold'
              ? `${s.holdSeconds ? `${s.holdSeconds}s hold` : 'hold time not entered'}${s.weight ? ` + ${s.weight}kg` : ''}`
              : `${s.reps || 0} reps @ ${s.weight || 0}kg ${mode === 'assisted' ? 'assist' : mode === 'bodyweight' ? 'added' : 'external'}`).join(' | ');
            const factor = mode === 'external' ? '' : Math.round(App.toNum(ex.bodyweightFactor, App.defaultBodyweightFactor(ex.name, mode)) * 100);
            rows.push([k, l.gym.status, ex.name, ex.muscleGroup, ex.category, ex.sets.length, mode, details, factor, ex.duration, vol, ex.caloriesBurned]);
          });
        }
        if (fmt === 'xlsx' && typeof XLSX !== 'undefined') {
          const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Last_7_Days');
          XLSX.writeFile(wb, `FitWith_RD_Last7Days_${App.state.selectedDate}.xlsx`);
        } else downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Last7Days_${App.state.selectedDate}.csv`);
        App.showToast(`Exported 7-day activity (${fmt.toUpperCase()})`, 'ok');
      };

      const exportMealsCSV = () => {
        const rows = [['Date', 'Time', 'Category', 'Meal', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fiber (g)']];
        Object.keys(App.state.dailyLogs).sort().forEach((k) => (App.state.dailyLogs[k].meals || []).forEach((m) => rows.push([k, m.time || '', m.category, m.name, m.calories, m.protein, m.carbs, m.fat, Number(m.fiber) || 0])));
        downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Meals_${App.formatDateKey()}.csv`);
      };

      const exportGymCSV = () => {
        const rows = [['Date', 'Status', 'Exercise', 'Muscle Group', 'Category', 'Sets', 'Load Type', 'Set Details', 'Bodyweight Contribution (%)', 'External Volume (kg·reps)', 'Duration (min)', 'Calories Burned (kcal)']];
        Object.keys(App.state.dailyLogs).sort().forEach((k) => {
          const g = App.state.dailyLogs[k].gym; if (!g) return;
          (g.exercises || []).forEach((ex) => {
            App.ensureExerciseDefaults(ex);
            const mode = App.getExerciseLoadMode(ex);
            const vol = mode === 'assisted' || mode === 'timed-hold' ? 0 : Math.round(ex.sets.reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0));
            const details = ex.sets.map((s) => mode === 'timed-hold'
              ? `${s.holdSeconds ? `${s.holdSeconds}s hold` : 'hold time not entered'}${s.weight ? ` + ${s.weight}kg` : ''}`
              : `${s.reps || 0} reps @ ${s.weight || 0}kg ${mode === 'assisted' ? 'assist' : mode === 'bodyweight' ? 'added' : 'external'}`).join(' | ');
            const factor = mode === 'external' ? '' : Math.round(App.toNum(ex.bodyweightFactor, App.defaultBodyweightFactor(ex.name, mode)) * 100);
            rows.push([k, g.status, ex.name, ex.muscleGroup, ex.category, ex.sets.length, mode, details, factor, vol, ex.duration, ex.caloriesBurned]);
          });
        });
        downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Workouts_${App.formatDateKey()}.csv`);
      };

      const exportBiometricsCSV = () => {
        const rows = [['Date', 'Weight (kg)', 'Height (cm)', 'BMI (kg/m2)', 'Water (ml)', 'Steps', 'Estimated Step Calories (kcal)', 'Sleep (hrs)']];
        const allKeys = Array.from(new Set([...Object.keys(App.state.weights), ...Object.keys(App.state.dailyLogs)])).sort();
        allKeys.forEach((k) => {
          const v = App.state.dailyLogs[k]?.vitals || {};
          const weight = App.state.weights[k]?.weight ?? '';
          const bmi = weight === '' ? null : App.calcBMI(weight);
          rows.push([k, weight, weight === '' ? '' : App.state.settings.heightCm ?? '', bmi === null ? '' : bmi.toFixed(1), v.waterMl || 0, v.steps || 0, App.estimateStepCalories(v.steps, weight === '' ? App.state.settings.startWeight : weight), v.sleepHrs || 0]);
        });
        downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Biometrics_${App.formatDateKey()}.csv`);
      };

      Object.assign(App, {
        downloadBlob,
        toCSV,
        downloadExerciseImportTemplate,
        downloadSampleExcel: downloadExerciseImportTemplate,
        importExcelTemplates,
        exportLast7Days,
        exportMealsCSV,
        exportGymCSV,
        exportBiometricsCSV,
      });
    }
