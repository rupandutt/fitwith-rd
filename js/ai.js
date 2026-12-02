export default function registerAI(App) {
      const callGemini = async (payload) => {
        const proxyUrl = App.DEPLOY_CFG?.aiProxyUrl || '';
        if (proxyUrl) {
          const headers = { 'Content-Type': 'application/json' };
          const u = App.runtime.currentUser;
          if (u && typeof u.getIdToken === 'function') {
            try { headers.Authorization = 'Bearer ' + (await u.getIdToken()); } catch {}
          }
          const res = await fetch(proxyUrl, { method: 'POST', headers, body: JSON.stringify({ payload }) });
          if (!res.ok) throw new Error('Proxy ' + res.status);
          return await res.json();
        }
        const apiKey = '';
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return await res.json();
      };

      const estimateMacrosLocal = (text) => {
        const t = text.toLowerCase();
        const dbFood = [
          ['chicken', 165, 31, 0, 4], ['egg', 72, 6, 1, 5], ['rice', 130, 3, 28, 0], ['oats', 150, 5, 27, 3],
          ['banana', 105, 1, 27, 0], ['whey', 120, 24, 3, 1], ['protein', 130, 25, 4, 2], ['paneer', 265, 18, 4, 20],
          ['salmon', 208, 20, 0, 13], ['bread', 80, 3, 15, 1], ['toast', 80, 3, 15, 1], ['milk', 120, 8, 12, 5],
          ['yogurt', 100, 10, 8, 2], ['roti', 110, 3, 22, 1], ['dal', 140, 9, 22, 2], ['avocado', 160, 2, 9, 15],
          ['peanut', 190, 7, 7, 16], ['pasta', 210, 7, 42, 1], ['salad', 95, 3, 12, 4], ['coffee', 60, 3, 6, 2],
        ];
        let c = 0, p = 0, cb = 0, f = 0, hits = 0;
        dbFood.forEach(([k, cal, pro, carb, fat]) => {
          if (t.includes(k)) {
            const m = t.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:x\\s*)?${k}|${k}\\s*(\\d+)`));
            const qty = m ? Math.min(6, Math.max(0.5, Number(m[1] || m[2]) > 20 ? Number(m[1] || m[2]) / 100 : Number(m[1] || m[2]))) : 1;
            c += cal * qty; p += pro * qty; cb += carb * qty; f += fat * qty; hits++;
          }
        });
        if (!hits) return { calories: 380, protein: 22, carbs: 42, fat: 13, source: 'Local' };
        return { calories: Math.round(c), protein: Math.round(p), carbs: Math.round(cb), fat: Math.round(f), source: 'Local' };
      };

      const estimateMacrosAI = async (desc) => {
        try {
          const data = await callGemini({
            contents: [{ role: 'user', parts: [{ text: `Estimate total calories, protein (g), carbs (g), fat (g) as integers for: "${desc}".` }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: { type: 'OBJECT', properties: { calories: { type: 'INTEGER' }, protein: { type: 'INTEGER' }, carbs: { type: 'INTEGER' }, fat: { type: 'INTEGER' } }, required: ['calories', 'protein', 'carbs', 'fat'] },
            },
          });
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) { const r = JSON.parse(raw); return { calories: Math.max(0, Math.round(r.calories)), protein: Math.max(0, Math.round(r.protein)), carbs: Math.max(0, Math.round(r.carbs)), fat: Math.max(0, Math.round(r.fat)), source: 'AI' }; }
        } catch {}
        return estimateMacrosLocal(desc);
      };

      const estimateMealFromPhotoAI = async (base64Data, mimeType = 'image/jpeg') => {
        try {
          const data = await callGemini({
            contents: [{ role: 'user', parts: [
              { text: 'Identify this meal and realistic portion size. Return concise mealName and integer calories, protein, carbs, fat.' },
              { inlineData: { mimeType, data: base64Data } },
            ]}],
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: { type: 'OBJECT', properties: { mealName: { type: 'STRING' }, calories: { type: 'INTEGER' }, protein: { type: 'INTEGER' }, carbs: { type: 'INTEGER' }, fat: { type: 'INTEGER' } }, required: ['mealName', 'calories', 'protein', 'carbs', 'fat'] },
            },
          });
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) return JSON.parse(raw);
        } catch {}
        return null;
      };

      const classifyExerciseLocal = (name) => {
        const n = String(name || '').toLowerCase();
        const rules = [
          [/bench|chest|pec|fly|push[\s-]?up|dip/, 'Chest', 'Compound Push'],
          [/deadlift|pull[\s-]?up|chin[\s-]?up|lat\b|row|pulldown|back/, 'Back', 'Compound Pull'],
          [/squat|leg\s?press|lunge|rdl|romanian|hamstring|quad|calf|calves|hip\s?thrust|bulgarian/, 'Legs', 'Lower Body'],
          [/overhead|ohp|military|shoulder|arnold/, 'Shoulders', 'Compound Push'],
          [/lateral\s?raise|rear\s?delt|face\s?pull|shrug/, 'Shoulders', 'Isolation'],
          [/bicep|curl|hammer/, 'Biceps', 'Isolation'],
          [/tricep|pushdown|skull\s?crush|kickback|extension/, 'Triceps', 'Isolation'],
          [/plank|crunch|ab\b|abs|leg\s?raise|russian\s?twist|core|hollow/, 'Core', 'Core / Stability'],
          [/run|treadmill|cycle|cycling|bike|row(er|ing)?|elliptical|jump\s?rope|hiit|walk|cardio|stair/, 'Cardio', 'Cardio / Conditioning'],
        ];
        for (const [rx, muscleGroup, category] of rules) {
          if (rx.test(n)) {
            const cat = (/fly|pec|extension|curl|calf|leg\s?curl/.test(n) && category !== 'Isolation') ? 'Isolation' : category;
            return { muscleGroup, category: cat, matched: true };
          }
        }
        return { muscleGroup: 'Full Body', category: 'Compound Push', matched: false };
      };

      const classifyExerciseAI = async (name) => {
        try {
          const data = await callGemini({
            contents: [{ role: 'user', parts: [{ text: `Classify gym exercise "${name}" into muscleGroup (${App.MUSCLE_GROUPS.join(', ')}) and category (${App.EXERCISE_CATEGORIES.join(', ')}).` }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: { type: 'OBJECT', properties: { muscleGroup: { type: 'STRING', enum: App.MUSCLE_GROUPS }, category: { type: 'STRING', enum: App.EXERCISE_CATEGORIES } }, required: ['muscleGroup', 'category'] },
            },
          });
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const p = JSON.parse(raw);
            if (App.MUSCLE_GROUPS.includes(p.muscleGroup) && App.EXERCISE_CATEGORIES.includes(p.category)) return p;
          }
        } catch {}
        return null;
      };

      const calcExerciseBurnMET = (ex) => {
        const bw = App.getLatestWeight();
        const dur = Math.max(1, Number(ex.duration) || Math.max(4, (ex.sets?.length || 3) * 3));
        const baseMet = { 'Lower Body': 6.0, 'Compound Pull': 5.6, 'Compound Push': 5.2, 'Cardio / Conditioning': 8.0, 'Core / Stability': 4.0, Isolation: 3.6 }[ex.category] || 4.8;
        const vol = (ex.sets || []).reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0);
        const densityBonus = Math.min(1.3, (vol / Math.max(1, bw * dur)) * 0.14);
        const met = Number((baseMet + densityBonus).toFixed(1));
        const kcal = Math.max(1, Math.round(((met * 3.5 * bw) / 200) * dur));
        return { caloriesBurned: kcal, metUsed: met, burnSource: 'ACSM_MET' };
      };

      const calcExercisesBurnAI = async (exercises) => {
        const bw = App.getLatestWeight(), targets = App.calcAutoTargets();
        const payloadList = exercises.map((ex, idx) => ({
          index: idx, name: ex.name, muscleGroup: ex.muscleGroup, category: ex.category,
          durationMin: Number(ex.duration) || Math.max(4, (ex.sets?.length || 3) * 3),
          sets: (ex.sets || []).length,
          totalReps: (ex.sets || []).reduce((a, s) => a + (Number(s.reps) || 0), 0),
          volumeKg: Math.round((ex.sets || []).reduce((a, s) => a + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0)),
        }));
        try {
          const data = await callGemini({
            contents: [{ role: 'user', parts: [{ text: `Sports physiologist calculation using ACSM MET equation Calories=(MET*3.5*BodyWeight_kg/200)*Duration_min. User sys_config: CurrentWeight=${bw}kg, TargetWeight=${App.state.settings.targetWeight}kg, DailyCalories=${targets.calories}kcal, Phase=${targets.phase}. Account for realistic inter-set rest inside durationMin. Exercises: ${JSON.stringify(payloadList)}` }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: { type: 'OBJECT', properties: { results: { type: 'ARRAY', items: { type: 'OBJECT', properties: { index: { type: 'INTEGER' }, caloriesBurned: { type: 'INTEGER' }, metUsed: { type: 'NUMBER' } }, required: ['index', 'caloriesBurned', 'metUsed'] } } }, required: ['results'] },
            },
          });
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.results)) {
              parsed.results.forEach((r) => {
                const ex = exercises[r.index];
                if (ex) { ex.caloriesBurned = Math.max(1, Math.round(r.caloriesBurned)); ex.metUsed = Number(r.metUsed) || 5.0; ex.burnSource = 'AI'; }
              });
              return 'AI';
            }
          }
        } catch {}
        exercises.forEach((ex) => Object.assign(ex, calcExerciseBurnMET(ex)));
        return 'ACSM_MET';
      };

      const ensureExerciseDefaults = (ex) => {
        if (!ex.id) ex.id = App.uid('ex');
        if (!ex.muscleGroup || !ex.category) {
          const c = classifyExerciseLocal(ex.name);
          ex.muscleGroup ||= c.muscleGroup; ex.category ||= c.category;
        }
        if (ex.duration === undefined || ex.duration === null) ex.duration = Math.max(4, (ex.sets?.length || 3) * 3);
        if (ex.caloriesBurned === undefined || ex.caloriesBurned === null) Object.assign(ex, calcExerciseBurnMET(ex));
        return ex;
      };

      Object.assign(App, {
        callGemini, estimateMacrosLocal, estimateMacrosAI, estimateMealFromPhotoAI,
        classifyExerciseLocal, classifyExerciseAI, calcExerciseBurnMET, calcExercisesBurnAI, ensureExerciseDefaults,
      });
    }
