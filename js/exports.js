export default function registerExports(App) {
      const downloadBlob = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
      };
      const toCSV = (rows) => rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');

      const downloadSampleExcel = () => {
        if (typeof XLSX === 'undefined') return App.showToast('Excel engine loading...', 'err');
        const rows = [['Template Name', 'Exercise', 'Default Sets', 'Default Reps', 'Default Weight (kg)', 'Muscle Group', 'Exercise Category', 'Default Duration (min)', 'Notes']];
        App.state.templates.forEach((t) => t.exercises.forEach((e) => rows.push([t.name, e.name, e.sets, e.reps, e.weight, e.muscleGroup || '', e.category || '', e.duration || 10, ''])));
        const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Workout_Templates');
        XLSX.writeFile(wb, 'FitWith_RD_Workout_Templates.xlsx');
        App.showToast('Downloaded sample Excel template', 'ok');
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
              grouped[tName] ||= [];
              grouped[tName].push({
                name: exName, sets: Number(row['Default Sets'] || row.Sets) || 3,
                reps: Number(row['Default Reps'] || row.Reps) || 10,
                weight: Number(row['Default Weight (kg)'] || row.Weight) || 0,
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
        const rows = [['Date', 'Status', 'Exercise', 'Muscle Group', 'Category', 'Sets', 'Reps x Weight', 'Duration (min)', 'Volume (kg)', 'Burn (kcal)']];
        for (let i = 0; i < 7; i++) {
          const k = App.shiftDateKey(App.state.selectedDate, -i), l = App.state.dailyLogs[k]; if (!l) continue;
          (l.gym?.exercises || []).forEach((ex) => {
            App.ensureExerciseDefaults(ex);
            const vol = Math.round(ex.sets.reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0));
            rows.push([k, l.gym.status, ex.name, ex.muscleGroup, ex.category, ex.sets.length, ex.sets.map((s) => `${s.weight}kgx${s.reps}`).join(' | '), ex.duration, vol, ex.caloriesBurned]);
          });
        }
        if (fmt === 'xlsx' && typeof XLSX !== 'undefined') {
          const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Last_7_Days');
          XLSX.writeFile(wb, `FitWith_RD_Last7Days_${App.state.selectedDate}.xlsx`);
        } else downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Last7Days_${App.state.selectedDate}.csv`);
        App.showToast(`Exported 7-day activity (${fmt.toUpperCase()})`, 'ok');
      };

      const exportMealsCSV = () => {
        const rows = [['Date', 'Category', 'Meal', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)']];
        Object.keys(App.state.dailyLogs).sort().forEach((k) => (App.state.dailyLogs[k].meals || []).forEach((m) => rows.push([k, m.category, m.name, m.calories, m.protein, m.carbs, m.fat])));
        downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Meals_${App.formatDateKey()}.csv`);
      };

      const exportGymCSV = () => {
        const rows = [['Date', 'Status', 'Exercise', 'Muscle Group', 'Category', 'Sets', 'Volume (kg)', 'Duration (min)', 'Calories Burned (kcal)']];
        Object.keys(App.state.dailyLogs).sort().forEach((k) => {
          const g = App.state.dailyLogs[k].gym; if (!g) return;
          (g.exercises || []).forEach((ex) => {
            App.ensureExerciseDefaults(ex);
            const vol = Math.round(ex.sets.reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0));
            rows.push([k, g.status, ex.name, ex.muscleGroup, ex.category, ex.sets.length, vol, ex.duration, ex.caloriesBurned]);
          });
        });
        downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Workouts_${App.formatDateKey()}.csv`);
      };

      const exportBiometricsCSV = () => {
        const rows = [['Date', 'Weight (kg)', 'Water (ml)', 'Steps', 'Sleep (hrs)']];
        const allKeys = Array.from(new Set([...Object.keys(App.state.weights), ...Object.keys(App.state.dailyLogs)])).sort();
        allKeys.forEach((k) => { const v = App.state.dailyLogs[k]?.vitals || {}; rows.push([k, App.state.weights[k]?.weight ?? '', v.waterMl || 0, v.steps || 0, v.sleepHrs || 0]); });
        downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `FitWith_RD_Biometrics_${App.formatDateKey()}.csv`);
      };

      Object.assign(App, { downloadBlob, toCSV, downloadSampleExcel, importExcelTemplates, exportLast7Days, exportMealsCSV, exportGymCSV, exportBiometricsCSV });
    }
