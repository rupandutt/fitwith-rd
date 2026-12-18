export default function registerSettings(App) {
      const lowCalorieThreshold = (sex) => sex === 'male' ? 1500 : sex === 'female' ? 1200 : Infinity;
      const isLowCalorieTarget = (calories, sex) => Number.isFinite(Number(calories)) && Number(calories) < lowCalorieThreshold(sex);
      const renderPlanEditor = (s, onboarding) => {
        const targets = App.calcAutoTargets({ ...s, calorieCyclingEnabled: false }, App.state.selectedDate);
        const hasGoal = Object.prototype.hasOwnProperty.call(App.CALORIE_GOALS, s.calorieGoal);
        const lowTarget = hasGoal && isLowCalorieTarget(targets.calories, s.sex);
        const riskAccepted = lowTarget && s.lowCalorieRiskAccepted === true &&
          Number(s.lowCalorieRiskAcceptedCalories) === targets.calories &&
          s.lowCalorieRiskAcceptedSex === s.sex;
        const activityOptions = Object.entries(App.ACTIVITY_LEVELS).map(([id, activity]) =>
          `<option value="${id}" ${s.activityLevel === id ? 'selected' : ''}>${App.esc(activity.label)} · ${activity.multiplier}</option>`
        ).join('');
        const dayOptions = App.DAYS_OF_WEEK.map((day, index) =>
          `<option value="${index}" ${Number(s.weighInDay) === index ? 'selected' : ''}>${day}</option>`
        ).join('');
        const calorieOptions = Object.entries(App.CALORIE_GOALS);
        const renderGoalGroup = (group, title) => `
          <div class="space-y-2">
            <div class="flex items-center justify-between"><h4 class="text-xs font-bold text-ink">${title}</h4><span class="text-[10px] text-muted">Daily target · % of maintenance</span></div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${calorieOptions.filter(([, goal]) => goal.phase === group).map(([id, goal]) => `
                <button type="button" data-calorie-goal="${id}" aria-pressed="${s.calorieGoal === id}" class="plan-goal-card text-left rounded-xl border ${s.calorieGoal === id ? 'border-brand bg-brand/5 ring-1 ring-brand/30' : 'border-line bg-card'} p-3 transition">
                  <span class="flex items-start justify-between gap-2"><span class="text-xs font-semibold text-ink">${App.esc(goal.label)}</span><span class="text-[10px] text-muted">${goal.rateKgPerWeek} kg/week</span></span>
                  <span class="block mt-2"><strong data-goal-calories="${id}" class="font-mono text-lg text-ink">—</strong><span class="text-[10px] text-muted"> kcal/day</span></span>
                  <span class="flex flex-wrap items-center gap-1.5 mt-1">
                    <span data-goal-percent="${id}" class="inline-flex items-center rounded-md bg-subtle px-2 py-0.5 text-[10px] font-semibold text-muted">—</span>
                    <span data-goal-caution="${id}" class="hidden inline-flex items-center whitespace-nowrap rounded-md border border-amberc/30 bg-amberc/10 px-2 py-0.5 text-[10px] font-semibold text-amberc">⚠ Low kcal</span>
                  </span>
                </button>
              `).join('')}
            </div>
          </div>`;
        return `
          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div><h2 class="font-display font-bold text-base text-ink">${onboarding ? 'Personal Calorie & Macro Plan Setup' : 'Calorie & Macro Plan'}</h2><p class="text-xs text-muted">${onboarding ? 'Complete your profile, choose your calorie goal and macro split, then save your plan.' : 'Mifflin–St Jeor estimates with editable calorie and macro targets.'}</p></div>
              <span id="cfg-phase" class="px-3 py-1 rounded-full bg-brand/10 text-brand text-xs font-semibold">${targets.phase} PROTOCOL</span>
            </div>
            ${onboarding ? `<div class="flex items-center justify-end gap-2 text-[10px] text-muted"><span id="plan-step-one-indicator" class="rounded-full bg-brand/10 px-2.5 py-1 text-brand font-semibold">1 · Profile</span><span>→</span><span id="plan-step-two-indicator" class="rounded-full bg-subtle px-2.5 py-1">2 · Your plan</span></div>` : ''}
            <div id="plan-profile-step" class="${onboarding ? '' : ''} space-y-3">
              <div><h3 class="font-display font-bold text-sm text-ink">Your profile</h3><p class="text-[10px] text-muted">Age, sex, height, weight, activity, and weigh-in day are required.</p></div>
              <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                <div><label for="cfg-age" class="text-[11px] text-muted block mb-1">Age (years) *</label><input id="cfg-age" type="number" min="15" max="80" step="1" value="${Number(s.age) > 0 ? s.age : ''}" placeholder="15–80" required class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
                <div><label for="cfg-sex" class="text-[11px] text-muted block mb-1">Gender / Sex *</label><select id="cfg-sex" required class="field-input w-full px-3 py-2 text-sm"><option value="" ${!['male', 'female'].includes(s.sex) ? 'selected' : ''}>Choose Male or Female</option><option value="male" ${s.sex === 'male' ? 'selected' : ''}>Male</option><option value="female" ${s.sex === 'female' ? 'selected' : ''}>Female</option></select></div>
                <div><label for="cfg-height" class="text-[11px] text-muted block mb-1">Height (cm) *</label><input id="cfg-height" type="number" min="0.1" step="0.1" value="${Number(s.heightCm) > 0 ? s.heightCm : ''}" placeholder="e.g., 168" required class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
                <div><label for="cfg-start" class="text-[11px] text-muted block mb-1">Current Weight (kg) *</label><input id="cfg-start" type="number" min="0.1" step="0.1" value="${Number(s.startWeight) > 0 ? s.startWeight : ''}" placeholder="e.g., 80" required class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
                <div class="sm:col-span-2 xl:col-span-1"><label for="cfg-activity" class="text-[11px] text-muted block mb-1">Activity Level *</label><select id="cfg-activity" required class="field-input w-full px-3 py-2 text-sm">${activityOptions}</select></div>
                <div><label for="cfg-dow" class="text-[11px] text-muted block mb-1">Weekly Weigh-In Day *</label><select id="cfg-dow" required class="field-input w-full px-3 py-2 text-sm">${dayOptions}</select></div>
              </div>
              <p class="rounded-lg border-l-2 border-skyc bg-subtle px-3 py-2 text-[10px] text-muted">Exercise: 15-30 min elevated HR · Intense: 45-120 min · Very intense: 2+ hrs</p>
              <p class="text-[10px] text-muted">Maintenance uses only the Mifflin–St Jeor formula: Male BMR = 10 × kg + 6.25 × cm − 5 × age + 5; Female uses −161. TDEE is rounded BMR × activity multiplier.</p>
              ${onboarding ? `<div class="flex justify-end"><button type="button" id="btn-plan-continue" class="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold">Continue to calorie options →</button></div>` : ''}
            </div>
            <div id="plan-target-step" class="${onboarding ? 'hidden' : ''} space-y-4">
              ${onboarding ? `<p class="text-xs text-muted">Your estimated maintenance is <strong id="cfg-maintenance-inline" class="text-ink">—</strong>. Select a goal to set your daily calories.</p>` : `<div class="flex flex-wrap items-baseline justify-between gap-2"><h3 class="font-display font-bold text-sm text-ink">Choose your calorie goal</h3><span class="text-[10px] text-muted">Estimated maintenance: <strong id="cfg-maintenance-inline" class="text-ink">—</strong></span></div>`}
              ${renderGoalGroup('MAINTENANCE', 'Maintain')}
              ${renderGoalGroup('CUT', 'Weight loss')}
              ${renderGoalGroup('BULK', 'Weight gain')}
              <div id="cfg-low-calorie-warning" role="alert" class="${lowTarget ? '' : 'hidden'} rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200 space-y-2.5">
                <div class="flex items-start gap-2.5">
                  <span class="shrink-0 text-sm leading-5" aria-hidden="true">⚠</span>
                  <p><strong class="font-bold">Warning Note</strong> <span id="cfg-low-calorie-warning-message">Your selected target (${targets.calories} kcal/day) is below the general minimum daily guideline (1,500 kcal for men / 1,200 kcal for women). Please consult a doctor or healthcare professional before following an extreme calorie deficit.</span></p>
                </div>
                <label class="flex items-center gap-2.5 cursor-pointer select-none font-semibold pt-2.5 border-t border-amber-500/20">
                  <input id="cfg-low-calorie-risk-accepted" type="checkbox" class="w-4 h-4 rounded accent-amber-600 cursor-pointer shrink-0" ${riskAccepted ? 'checked' : ''} />
                  <span>I understand and accept the risks</span>
                </label>
              </div>
              <div class="space-y-2">
                <div><h3 class="font-display font-bold text-sm text-ink">Macro split</h3><p class="text-[10px] text-muted">Grams are calculated from the active daily calories.</p></div>
                <div class="flex flex-wrap gap-2">
                  ${Object.entries(App.MACRO_PRESETS).map(([id, preset]) => `<button type="button" data-macro-preset="${id}" aria-pressed="${s.macroPreset === id}" class="rounded-full border ${s.macroPreset === id ? 'border-brand bg-brand/10 text-brand' : 'border-line bg-subtle text-muted'} px-3 py-1.5 text-[10px] font-semibold transition">${App.esc(preset.label)} · ${preset.proteinPct}% P / ${preset.carbsPct}% C / ${preset.fatPct}% F${id === 'balanced' ? ' · Default' : ''}</button>`).join('')}
                </div>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div><label for="cfg-target" class="text-[11px] text-muted block mb-1">Target Weight (kg)</label><input id="cfg-target" type="number" min="0.1" step="0.1" value="${hasGoal ? targets.targetWeight : ''}" placeholder="Choose a goal first" class="field-input w-full px-3 py-2 font-mono text-sm" /><div id="cfg-target-sync" class="hidden text-[10px] text-mint mt-1">Synced to Current Weight</div></div>
                <div><label for="cfg-cal" class="text-[11px] text-muted block mb-1">Daily Calories (kcal)</label><input id="cfg-cal" type="number" min="1" step="1" value="${hasGoal ? targets.calories : ''}" placeholder="Choose a goal first" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
                <div><label for="cfg-protein" class="text-[11px] text-muted block mb-1">Protein (g)</label><input id="cfg-protein" type="number" min="0" step="1" value="${hasGoal ? targets.protein : ''}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
                <div><label for="cfg-carbs" class="text-[11px] text-muted block mb-1">Carbs (g)</label><input id="cfg-carbs" type="number" min="0" step="1" value="${hasGoal ? targets.carbs : ''}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
                <div><label for="cfg-fat" class="text-[11px] text-muted block mb-1">Fat (g)</label><input id="cfg-fat" type="number" min="0" step="1" value="${hasGoal ? targets.fat : ''}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              </div>
              <p id="cfg-calc-message" class="text-[10px] text-muted">Select a calorie goal to calculate targets. All calorie and macro fields are editable.</p>
              <div class="grid grid-cols-3 gap-3 bg-subtle border border-line rounded-xl p-3.5 text-center font-mono">
                <div><div class="text-[10px] text-skyc font-semibold">PROTEIN TARGET</div><div id="cfg-prev-pro" class="text-lg font-bold text-ink mt-0.5">${hasGoal ? targets.protein : '—'}g</div></div>
                <div><div class="text-[10px] text-amberc font-semibold">CARBS TARGET</div><div id="cfg-prev-carb" class="text-lg font-bold text-ink mt-0.5">${hasGoal ? targets.carbs : '—'}g</div></div>
                <div><div class="text-[10px] text-brand font-semibold">FAT TARGET</div><div id="cfg-prev-fat" class="text-lg font-bold text-ink mt-0.5">${hasGoal ? targets.fat : '—'}g</div></div>
              </div>
              <p id="cfg-plan-error" class="hidden text-xs text-brand" role="alert"></p>
              ${onboarding ? `<div class="flex flex-wrap items-center justify-between gap-2"><button type="button" id="btn-plan-back" class="px-4 py-2 rounded-xl bg-subtle border border-line text-xs font-semibold text-ink">← Back to profile</button><button type="button" id="btn-save-plan" class="px-5 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold">Save &amp; Start My Plan</button></div>` : ''}
            </div>
          </div>`;
      };

      const bindPlanEditor = (s, onboarding) => {
        const { state } = App;
        let selectedGoal = Object.prototype.hasOwnProperty.call(App.CALORIE_GOALS, s.calorieGoal) ? s.calorieGoal : null;
        let macroPreset = Object.prototype.hasOwnProperty.call(App.MACRO_PRESETS, s.macroPreset) ? s.macroPreset : 'balanced';
        let targetWeightManual = Boolean(s.targetWeightManual);
        let dailyCaloriesManual = Boolean(s.dailyCaloriesManual);
        let manualMacros = { ...App.DEFAULT_SETTINGS.manualMacros, ...(s.manualMacros || {}) };
        let lastCalorieTarget = App.calcAutoTargets({ ...s, calorieCyclingEnabled: false }, state.selectedDate).calories;
        let lastRiskSex = s.sex;
        let riskAcknowledged = isLowCalorieTarget(lastCalorieTarget, s.sex) &&
          s.lowCalorieRiskAccepted === true &&
          Number(s.lowCalorieRiskAcceptedCalories) === lastCalorieTarget &&
          s.lowCalorieRiskAcceptedSex === s.sex;

        const getProfile = () => ({
          ...s,
          age: document.getElementById('cfg-age').value.trim() === '' ? null : Number(document.getElementById('cfg-age').value),
          sex: document.getElementById('cfg-sex').value || null,
          heightCm: document.getElementById('cfg-height').value.trim() === '' ? null : Number(document.getElementById('cfg-height').value),
          startWeight: document.getElementById('cfg-start').value.trim() === '' ? null : Number(document.getElementById('cfg-start').value),
          activityLevel: document.getElementById('cfg-activity').value,
          weighInDay: Number(document.getElementById('cfg-dow').value),
          calorieGoal: selectedGoal,
          macroPreset,
          calorieCyclingEnabled: false,
        });
        const format = (value) => Number(value).toLocaleString('en-US');
        const direction = (goalId) => App.CALORIE_GOALS[goalId]?.phase || null;
        const updateGoalCards = (profile) => {
          const maintenance = App.estimateMaintenanceCalories(profile);
          document.getElementById('cfg-maintenance-inline').textContent = maintenance === null ? 'Complete profile to estimate' : `${format(maintenance)} kcal/day`;
          Object.entries(App.CALORIE_GOALS).forEach(([id, goal]) => {
            const calorieValue = maintenance === null ? null : Math.max(1, maintenance + goal.adjustment);
            const caloriesEl = document.querySelector(`[data-goal-calories="${id}"]`);
            const percentEl = document.querySelector(`[data-goal-percent="${id}"]`);
            const cautionEl = document.querySelector(`[data-goal-caution="${id}"]`);
            const card = document.querySelector(`[data-calorie-goal="${id}"]`);
            caloriesEl.textContent = calorieValue === null ? '—' : format(calorieValue);
            percentEl.textContent = calorieValue === null || !maintenance ? 'Enter profile first' : `${Math.round((calorieValue / maintenance) * 100)}% of maintenance`;
            cautionEl.classList.toggle('hidden', calorieValue === null || !isLowCalorieTarget(calorieValue, profile.sex));
            card.setAttribute('aria-pressed', String(selectedGoal === id));
            card.classList.toggle('border-brand', selectedGoal === id);
            card.classList.toggle('bg-brand/5', selectedGoal === id);
            card.classList.toggle('ring-1', selectedGoal === id);
            card.classList.toggle('ring-brand/30', selectedGoal === id);
            card.classList.toggle('border-line', selectedGoal !== id);
            card.classList.toggle('bg-card', selectedGoal !== id);
          });
        };
        const updateTargetLock = () => {
          const targetInput = document.getElementById('cfg-target');
          const synced = selectedGoal === 'maintain';
          targetInput.disabled = synced || !selectedGoal;
          document.getElementById('cfg-target-sync').classList.toggle('hidden', !synced);
        };
        const updateRiskWarning = (profile, calories, resetAcknowledgement = false) => {
          const warning = document.getElementById('cfg-low-calorie-warning');
          const message = document.getElementById('cfg-low-calorie-warning-message');
          const checkbox = document.getElementById('cfg-low-calorie-risk-accepted');
          const isLow = Boolean(selectedGoal) && isLowCalorieTarget(calories, profile.sex);
          if (!isLow || resetAcknowledgement) riskAcknowledged = false;
          warning.classList.toggle('hidden', !isLow);
          message.textContent = `Your selected target (${format(calories)} kcal/day) is below the general minimum daily guideline (1,500 kcal for men / 1,200 kcal for women). Please consult a doctor or healthcare professional before following an extreme calorie deficit.`;
          checkbox.checked = isLow && riskAcknowledged;
          [document.getElementById('btn-save-plan'), document.getElementById('btn-save-cfg')].filter(Boolean).forEach((button) => {
            const disabled = isLow && !checkbox.checked;
            button.disabled = disabled;
            button.classList.toggle('opacity-50', disabled);
            button.classList.toggle('cursor-not-allowed', disabled);
          });
        };
        const refresh = (source = 'initial') => {
          const profile = getProfile();
          const currentWeight = Number(profile.startWeight);
          if (source === 'profile') {
            dailyCaloriesManual = false;
            manualMacros = { protein: null, carbs: null, fat: null };
            if (selectedGoal === 'maintain' && Number.isFinite(currentWeight) && currentWeight > 0) {
              document.getElementById('cfg-target').value = currentWeight.toFixed(1);
            } else if (selectedGoal && !targetWeightManual) {
              const suggested = App.calcSuggestedTargetWeight(profile, selectedGoal);
              if (suggested !== null) document.getElementById('cfg-target').value = suggested.toFixed(1);
            }
          }
          updateGoalCards(profile);
          const caloriesInput = document.getElementById('cfg-cal');
          if (selectedGoal && !dailyCaloriesManual) {
            const suggestedCalories = App.calculateGoalCalories(profile, selectedGoal);
            caloriesInput.value = suggestedCalories === null ? '' : String(suggestedCalories);
          }
          const calories = Number(caloriesInput.value);
          if (source === 'profile' || source === 'goal' || source === 'preset' || source === 'calories') {
            manualMacros = { protein: null, carbs: null, fat: null };
            if (Number.isFinite(calories) && calories > 0 && selectedGoal) {
              const preset = App.MACRO_PRESETS[macroPreset];
              document.getElementById('cfg-protein').value = String(Math.round((calories * preset.proteinPct / 100) / 4));
              document.getElementById('cfg-carbs').value = String(Math.round((calories * preset.carbsPct / 100) / 4));
              document.getElementById('cfg-fat').value = String(Math.round((calories * preset.fatPct / 100) / 9));
            }
          }
          const targetInput = document.getElementById('cfg-target');
          if (selectedGoal === 'maintain' && Number.isFinite(currentWeight) && currentWeight > 0) targetInput.value = currentWeight.toFixed(1);
          updateTargetLock();
          const targetWeight = Number(targetInput.value);
          const preview = App.calcAutoTargets({
            ...profile, calorieGoal: selectedGoal, macroPreset, targetWeight,
            targetWeightManual, dailyCalories: calories, dailyCaloriesManual, manualMacros,
          });
          if (selectedGoal) {
            if (!dailyCaloriesManual && Number.isFinite(calories)) caloriesInput.value = String(preview.calories);
            document.getElementById('cfg-protein').value = String(preview.protein);
            document.getElementById('cfg-carbs').value = String(preview.carbs);
            document.getElementById('cfg-fat').value = String(preview.fat);
          }
          document.getElementById('cfg-phase').textContent = `${preview.phase} PROTOCOL`;
          document.getElementById('cfg-prev-pro').textContent = selectedGoal ? `${preview.protein}g` : '—g';
          document.getElementById('cfg-prev-carb').textContent = selectedGoal ? `${preview.carbs}g` : '—g';
          document.getElementById('cfg-prev-fat').textContent = selectedGoal ? `${preview.fat}g` : '—g';
          document.getElementById('cfg-calc-message').textContent = selectedGoal
            ? 'Mifflin–St Jeor estimate; exact goal adjustment shown above. Targets are estimates, not medical advice. You can edit calories and macros.'
            : 'Select a calorie goal to calculate its exact daily target and macro split.';
          const targetChanged = preview.calories !== lastCalorieTarget || profile.sex !== lastRiskSex;
          updateRiskWarning(profile, preview.calories, targetChanged);
          lastCalorieTarget = preview.calories;
          lastRiskSex = profile.sex;
        };
        const showError = (message) => {
          const error = document.getElementById('cfg-plan-error');
          error.textContent = message;
          error.classList.toggle('hidden', !message);
        };
        const goToPlan = () => {
          const profile = getProfile();
          const valid = Number.isInteger(profile.age) && profile.age >= 15 && profile.age <= 80 &&
            ['male', 'female'].includes(profile.sex) &&
            Number.isFinite(profile.heightCm) && profile.heightCm > 0 &&
            Number.isFinite(profile.startWeight) && profile.startWeight > 0 &&
            Object.prototype.hasOwnProperty.call(App.ACTIVITY_LEVELS, profile.activityLevel) &&
            Number.isInteger(profile.weighInDay) && profile.weighInDay >= 0 && profile.weighInDay <= 6;
          ['cfg-age', 'cfg-sex', 'cfg-height', 'cfg-start', 'cfg-activity', 'cfg-dow'].forEach((id) => {
            const field = document.getElementById(id);
            field.setAttribute('aria-invalid', String(!field.checkValidity()));
          });
          if (!valid) {
            showError('Complete every required profile field. Age must be a whole number from 15 to 80.');
            return false;
          }
          showError('');
          if (onboarding && !document.getElementById('plan-profile-step').classList.contains('hidden')) {
            document.getElementById('plan-profile-step').classList.add('hidden');
            document.getElementById('plan-target-step').classList.remove('hidden');
            document.getElementById('plan-step-one-indicator').className = 'rounded-full bg-mint/10 px-2.5 py-1 text-mint font-semibold';
            document.getElementById('plan-step-two-indicator').className = 'rounded-full bg-brand/10 px-2.5 py-1 text-brand font-semibold';
            refresh('profile');
          }
          return true;
        };
        const savePlan = async () => {
          if (!goToPlan()) return;
          const profile = getProfile();
          const targetWeight = Number(document.getElementById('cfg-target').value);
          const dailyCalories = Number(document.getElementById('cfg-cal').value);
          const macros = {
            protein: Number(document.getElementById('cfg-protein').value),
            carbs: Number(document.getElementById('cfg-carbs').value),
            fat: Number(document.getElementById('cfg-fat').value),
          };
          const activeTargets = App.calcAutoTargets({
            ...profile, calorieGoal: selectedGoal, macroPreset, targetWeight,
            targetWeightManual, dailyCalories, dailyCaloriesManual, manualMacros,
          });
          const lowTarget = isLowCalorieTarget(activeTargets.calories, profile.sex);
          const riskCheckbox = document.getElementById('cfg-low-calorie-risk-accepted');
          if (lowTarget && !riskCheckbox.checked) {
            App.showToast('Please check "I understand and accept the risks" to save a low-calorie plan', 'err');
            return;
          }
          if (state.settings.calorieCyclingEnabled === true) {
            const cycleCandidate = {
              ...profile, calorieGoal: selectedGoal, macroPreset, targetWeight, targetWeightManual,
              dailyCalories, dailyCaloriesManual, manualMacros,
              calorieCyclingEnabled: true,
              calorieCycleHighDays: state.settings.calorieCycleHighDays,
            };
            const lowestCycleTarget = Math.min(...Array.from({ length: 7 }, (_, index) =>
              App.calcAutoTargets(cycleCandidate, App.shiftDateKey('2024-01-07', index)).calories
            ));
            if (isLowCalorieTarget(lowestCycleTarget, profile.sex)) {
              showError('This plan would cycle at least one day below the general minimum. Turn off cycling or raise the weekly-average target first.');
              return;
            }
          }
          if (!selectedGoal || !Number.isFinite(targetWeight) || targetWeight <= 0 ||
              !Number.isFinite(dailyCalories) || dailyCalories <= 0 ||
              Object.values(macros).some((value) => !Number.isFinite(value) || value < 0)) {
            showError('Choose a goal and enter a valid target weight, calorie target, and all three macro values.');
            return;
          }
          state.settings = App.normalizeSettings({
            ...state.settings,
            profileCompleted: true,
            startWeight: profile.startWeight,
            heightCm: profile.heightCm,
            age: profile.age,
            sex: profile.sex,
            activityLevel: profile.activityLevel,
            weighInDay: profile.weighInDay,
            calorieGoal: selectedGoal,
            macroPreset,
            targetWeight: selectedGoal === 'maintain' ? profile.startWeight : targetWeight,
            dailyCalories,
            targetWeightManual: selectedGoal !== 'maintain' && targetWeightManual,
            dailyCaloriesManual,
            lowCalorieRiskAccepted: lowTarget && riskCheckbox.checked,
            lowCalorieRiskAcceptedCalories: lowTarget ? activeTargets.calories : null,
            lowCalorieRiskAcceptedSex: lowTarget ? profile.sex : null,
            manualMacros: Object.fromEntries(Object.entries(manualMacros).map(([key, value]) => [
              key, value === null || value === undefined ? null : Math.round(macros[key]),
            ])),
            ...(!onboarding ? {
              waterBottleMl: Math.max(100, Number(document.getElementById('cfg-bml').value) || 750),
              waterGoalBottles: Math.max(1, Number(document.getElementById('cfg-bgoal').value) || 4),
              stepsGoal: Math.max(500, Number(document.getElementById('cfg-steps').value) || 9000),
              sleepGoal: Math.max(4, Number(document.getElementById('cfg-sleep').value) || 7.5),
              modules: { water: document.getElementById('cfg-mod-water').checked, steps: document.getElementById('cfg-mod-steps').checked, sleep: document.getElementById('cfg-mod-sleep').checked },
            } : {}),
          });
          const saved = await App.persistDoc('settings', 'main', state.settings);
          App.showToast(saved ? 'Calorie and macro plan saved' : 'Plan saved locally; cloud sync will retry', saved ? 'ok' : 'info');
          if (onboarding) state.view = 'overview';
          App.renderView();
        };

        document.querySelectorAll('.plan-goal-card').forEach((card) => card.addEventListener('click', () => {
          const nextGoal = card.dataset.calorieGoal;
          const goalChanged = nextGoal !== selectedGoal;
          const profile = getProfile();
          const currentWeight = Number(profile.startWeight);
          const previousDirection = direction(selectedGoal);
          const nextDirection = direction(nextGoal);
          const targetInputValue = document.getElementById('cfg-target').value.trim();
          let targetWeight = targetInputValue === '' ? NaN : Number(targetInputValue);
          if (nextGoal === 'maintain') {
            targetWeight = currentWeight;
            targetWeightManual = false;
          } else if (previousDirection !== nextDirection) {
            const targetIsWrongSide = !Number.isFinite(targetWeight) ||
              (nextDirection === 'CUT' && targetWeight >= currentWeight) ||
              (nextDirection === 'BULK' && targetWeight <= currentWeight);
            if (targetIsWrongSide) {
              targetWeight = App.calcSuggestedTargetWeight(profile, nextGoal);
              targetWeightManual = false;
            }
          }
          selectedGoal = nextGoal;
          if (goalChanged) riskAcknowledged = false;
          dailyCaloriesManual = false;
          manualMacros = { protein: null, carbs: null, fat: null };
          if (Number.isFinite(targetWeight) && targetWeight > 0) document.getElementById('cfg-target').value = targetWeight.toFixed(1);
          refresh('goal');
        }));
        document.querySelectorAll('[data-macro-preset]').forEach((button) => button.addEventListener('click', () => {
          macroPreset = button.dataset.macroPreset;
          manualMacros = { protein: null, carbs: null, fat: null };
          document.querySelectorAll('[data-macro-preset]').forEach((item) => {
            const active = item.dataset.macroPreset === macroPreset;
            item.setAttribute('aria-pressed', String(active));
            item.classList.toggle('border-brand', active);
            item.classList.toggle('bg-brand/10', active);
            item.classList.toggle('text-brand', active);
            item.classList.toggle('border-line', !active);
            item.classList.toggle('bg-subtle', !active);
            item.classList.toggle('text-muted', !active);
          });
          refresh('preset');
        }));
        ['cfg-age', 'cfg-sex', 'cfg-height', 'cfg-start', 'cfg-activity', 'cfg-dow'].forEach((id) => {
          const input = document.getElementById(id);
          input.addEventListener(id === 'cfg-sex' || id === 'cfg-activity' || id === 'cfg-dow' ? 'change' : 'input', () => {
            refresh('profile');
            if (id === 'cfg-start' && selectedGoal === 'maintain') document.getElementById('cfg-target').value = Number(input.value).toFixed(1);
          });
        });
        document.getElementById('cfg-target').addEventListener('input', () => {
          if (selectedGoal !== 'maintain') targetWeightManual = true;
          refresh('target');
        });
        document.getElementById('cfg-cal').addEventListener('input', () => {
          dailyCaloriesManual = true;
          refresh('calories');
        });
        [['protein', 'cfg-protein'], ['carbs', 'cfg-carbs'], ['fat', 'cfg-fat']].forEach(([key, id]) => {
          document.getElementById(id).addEventListener('input', () => {
            manualMacros[key] = Number(document.getElementById(id).value);
            refresh('macro');
          });
        });
        document.getElementById('cfg-low-calorie-risk-accepted').addEventListener('change', (event) => {
          riskAcknowledged = event.currentTarget.checked;
          updateRiskWarning(getProfile(), lastCalorieTarget);
        });
        document.getElementById('btn-save-plan')?.addEventListener('click', savePlan);
        document.getElementById('btn-plan-continue')?.addEventListener('click', goToPlan);
        document.getElementById('btn-plan-back')?.addEventListener('click', () => {
          document.getElementById('plan-profile-step').classList.remove('hidden');
          document.getElementById('plan-target-step').classList.add('hidden');
          document.getElementById('plan-step-one-indicator').className = 'rounded-full bg-brand/10 px-2.5 py-1 text-brand font-semibold';
          document.getElementById('plan-step-two-indicator').className = 'rounded-full bg-subtle px-2.5 py-1';
          showError('');
        });
        if (!onboarding) {
          document.getElementById('plan-profile-step').classList.remove('hidden');
          document.getElementById('plan-target-step').classList.remove('hidden');
        }
        refresh('initial');
        return savePlan;
      };

      App.renderPlanOnboarding = (main) => {
        const { state } = App;
        main.innerHTML = `<div class="max-w-3xl mx-auto space-y-5"><div class="text-center space-y-2"><div class="text-xs font-semibold uppercase tracking-wider text-brand">Welcome to FitWith_RD</div><h1 class="font-display text-2xl font-extrabold text-ink">Build your personal plan</h1><p class="max-w-xl mx-auto text-xs text-muted">Two quick steps personalize the calorie and macro targets used across your app. Your existing logs and records stay untouched.</p></div>${renderPlanEditor(state.settings, true)}</div>`;
        bindPlanEditor(state.settings, true);
      };

      App.renderSettings = (main) => {
        const { state, esc, persistDoc, showToast, openModal, closeModal, renderView, DAYS_OF_WEEK } = App;
        const s = state.settings, u = App.runtime.currentUser;
        const isSignedIn = Boolean(u && !u.isAnonymous);
        const cycleBase = App.calcAutoTargets({ ...s, calorieCyclingEnabled: false }, state.selectedDate).calories;
        const highDaysCount = s.calorieCycleHighDays.filter(Boolean).length;
        const highDayTarget = cycleBase + 150;
        const lowDayAdjustment = Math.floor((150 * highDaysCount) / Math.max(1, 7 - highDaysCount));
        const lowDayRemainder = (150 * highDaysCount) % Math.max(1, 7 - highDaysCount);
        const lowDayTarget = cycleBase - lowDayAdjustment;
        const lowestLowDayTarget = highDaysCount > 0 && highDaysCount < 7
          ? lowDayTarget - (lowDayRemainder ? 1 : 0)
          : lowDayTarget;

        main.innerHTML = `
          ${renderPlanEditor(s, false)}

          <div class="soft-card p-5 space-y-4">
            <h3 class="font-display font-bold text-sm text-ink">Daily Vitals Goals & Modules</h3>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div><label class="text-[11px] text-muted block mb-1">Bottle Size (ml)</label><input id="cfg-bml" type="number" value="${s.waterBottleMl}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-muted block mb-1">Bottles / Day Goal</label><input id="cfg-bgoal" type="number" value="${s.waterGoalBottles}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-muted block mb-1">Daily Steps Goal</label><input id="cfg-steps" type="number" step="500" value="${s.stepsGoal}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-muted block mb-1">Daily Sleep Goal (hrs)</label><input id="cfg-sleep" type="number" step="0.5" value="${s.sleepGoal}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div class="flex flex-wrap gap-4 text-xs text-ink">
                <label class="inline-flex items-center gap-1.5"><input id="cfg-mod-water" type="checkbox" class="accent-brand" ${s.modules.water ? 'checked' : ''}/> Hydration</label>
                <label class="inline-flex items-center gap-1.5"><input id="cfg-mod-steps" type="checkbox" class="accent-brand" ${s.modules.steps ? 'checked' : ''}/> Steps</label>
                <label class="inline-flex items-center gap-1.5"><input id="cfg-mod-sleep" type="checkbox" class="accent-brand" ${s.modules.sleep ? 'checked' : ''}/> Sleep</label>
              </div>
              <button id="btn-save-cfg" class="px-5 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:opacity-90 transition">Save Configuration</button>
            </div>
          </div>

          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div><h3 class="font-display font-bold text-sm text-ink">Calorie Cycling</h3><p class="mt-1 text-xs text-muted">Shift calories to selected high days while preserving your weekly average. Changes only daily targets; they do not add exercise calories.</p></div>
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-ink"><input id="cycle-enabled" type="checkbox" class="accent-brand" ${s.calorieCyclingEnabled ? 'checked' : ''} /> Enable cycling</label>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              ${App.DAYS_OF_WEEK.map((day, index) => `<label class="flex items-center gap-2 rounded-xl border border-line bg-subtle px-3 py-2 text-xs"><input type="checkbox" data-cycle-day="${index}" class="accent-brand" ${s.calorieCycleHighDays[index] ? 'checked' : ''} /><span>${day}</span></label>`).join('')}
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3 text-xs">
              <p id="cycle-summary" class="text-muted">${s.calorieCyclingEnabled && highDaysCount > 0 && highDaysCount < 7 ? `High days: about ${highDayTarget} kcal · Other days: ${lowestLowDayTarget === lowDayTarget ? `${lowDayTarget} kcal` : `${lowestLowDayTarget}–${lowDayTarget} kcal`} · Weekly average: ${cycleBase} kcal/day` : `Your current daily average: ${cycleBase} kcal. Select between 1 and 6 high days to cycle.`}</p>
              <button id="btn-save-cycle" type="button" class="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white">Save Cycling</button>
            </div>
            <p id="cycle-error" role="alert" class="hidden text-xs text-brand"></p>
          </div>

          <div class="soft-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div><h3 class="font-display font-bold text-sm text-ink">Weekly Coaching Check-In</h3><p class="mt-1 text-xs text-muted">Review a small data-based calorie adjustment, or keep your current plan.</p></div>
            <button id="btn-settings-checkin" type="button" class="rounded-xl bg-skyc px-4 py-2.5 text-xs font-semibold text-white">Preview Weekly Check-In</button>
          </div>

          <div class="soft-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 class="font-display font-bold text-sm text-ink">Account & Multi-Device Cloud Sync</h3>
              <p class="text-xs text-muted mt-0.5">${isSignedIn ? `Signed in as <strong class="text-ink">${esc(u.email)}</strong> · Offline-first Firestore sync active.` : 'Sign in with Google or Email to sync your private logs securely across phone and desktop.'}</p>
            </div>
            <div class="flex flex-wrap gap-2 text-xs">
              ${isSignedIn
                ? `<button id="btn-cfg-signout" class="px-4 py-2 rounded-xl bg-subtle border border-line text-ink font-semibold hover:border-brand transition">Sign Out</button>`
                : `<button id="btn-cfg-signin" class="px-4 py-2 rounded-xl bg-ink text-card font-semibold hover:opacity-90 transition">Sign In / Create Account</button>`}
            </div>
          </div>

          <div class="soft-card p-5 space-y-4">
            <h3 class="font-display font-bold text-sm text-ink">Data Export, Backup & Privacy</h3>
            <div class="flex flex-wrap gap-2 text-xs">
              <button id="btn-exp-meals" class="px-3.5 py-2 rounded-xl bg-subtle border border-line text-ink font-medium hover:border-brand transition">Export Meals (CSV)</button>
              <button id="btn-exp-gym" class="px-3.5 py-2 rounded-xl bg-subtle border border-line text-ink font-medium hover:border-brand transition">Export Workouts (CSV)</button>
              <button id="btn-exp-bio" class="px-3.5 py-2 rounded-xl bg-subtle border border-line text-ink font-medium hover:border-brand transition">Export Weight & Vitals (CSV)</button>
              <button id="btn-exp-json" class="px-3.5 py-2 rounded-xl bg-subtle border border-line text-ink font-medium hover:border-skyc transition">Full JSON Backup</button>
              <label class="px-3.5 py-2 rounded-xl bg-subtle border border-line text-ink font-medium cursor-pointer hover:border-skyc transition">Import JSON<input id="inp-imp-json" type="file" accept=".json" class="hidden" /></label>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line text-xs">
              <span class="text-muted">Need a fresh start? Export a backup first before deleting your stored records.</span>
              <button id="btn-wipe-data" class="px-4 py-2 rounded-xl bg-brand/10 text-brand font-semibold hover:bg-brand hover:text-white transition">Delete My Data</button>
            </div>
          </div>
        `;

        const savePlan = bindPlanEditor(s, false);
        document.getElementById('btn-save-cfg')?.addEventListener('click', savePlan);
        document.getElementById('btn-settings-checkin')?.addEventListener('click', () => App.openWeeklyCheckinModal(state.selectedDate));
        document.getElementById('btn-save-cycle')?.addEventListener('click', async () => {
          const error = document.getElementById('cycle-error');
          const enabled = document.getElementById('cycle-enabled').checked;
          const highDays = Array.from({ length: 7 }, (_, index) => document.querySelector(`[data-cycle-day="${index}"]`).checked);
          const selectedDays = highDays.filter(Boolean).length;
          if (enabled && (selectedDays < 1 || selectedDays > 6)) {
            error.textContent = 'Choose between 1 and 6 high days to keep a meaningful weekly balance.';
            error.classList.remove('hidden');
            return;
          }
          if (enabled) {
            const baseCalories = App.calcAutoTargets({ ...state.settings, calorieCyclingEnabled: false }, state.selectedDate).calories;
            const lowestCalories = baseCalories - Math.ceil((150 * selectedDays) / (7 - selectedDays));
            if (isLowCalorieTarget(lowestCalories, state.settings.sex)) {
              error.textContent = 'This schedule would lower at least one day below the general minimum. Raise your weekly-average target before enabling cycling.';
              error.classList.remove('hidden');
              return;
            }
          }
          error.classList.add('hidden');
          state.settings.calorieCyclingEnabled = enabled;
          state.settings.calorieCycleHighDays = highDays;
          const saved = await persistDoc('settings', 'main', state.settings);
          showToast(saved ? 'Calorie cycling saved; weekly average preserved.' : 'Cycling saved locally; cloud sync will retry.', saved ? 'ok' : 'info');
          renderView();
        });

        document.getElementById('btn-cfg-signin')?.addEventListener('click', App.openAuthModal);
        document.getElementById('btn-cfg-signout')?.addEventListener('click', App.signOutUser);
        document.getElementById('btn-exp-meals')?.addEventListener('click', App.exportMealsCSV);
        document.getElementById('btn-exp-gym')?.addEventListener('click', App.exportGymCSV);
        document.getElementById('btn-exp-bio')?.addEventListener('click', App.exportBiometricsCSV);
        document.getElementById('btn-exp-json')?.addEventListener('click', () => App.downloadBlob(new Blob([JSON.stringify({ settings: state.settings, dailyLogs: state.dailyLogs, weights: state.weights, templates: state.templates, favorites: state.favorites }, null, 2)], { type: 'application/json' }), `FitWith_RD_Backup_${App.formatDateKey()}.json`));
        document.getElementById('inp-imp-json')?.addEventListener('change', (ev) => {
          const f = ev.target.files?.[0]; if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            try {
              const p = JSON.parse(r.result);
              if (p.settings) state.settings = App.normalizeSettings(p.settings);
              if (p.dailyLogs) state.dailyLogs = p.dailyLogs; if (p.weights) state.weights = p.weights;
              if (p.templates) state.templates = p.templates; if (p.favorites) state.favorites = p.favorites;
              App.saveLocal(); App.applyTheme(); showToast('Backup restored', 'ok'); renderView();
            } catch { showToast('Invalid JSON backup file', 'err'); }
          };
          r.readAsText(f);
        });
        document.getElementById('btn-wipe-data')?.addEventListener('click', () => {
          openModal('Delete All Stored Data?', `
            <div class="space-y-4 text-xs text-muted">
              <p>This permanently deletes your meals, workouts, weigh-ins, and resets settings locally${isSignedIn ? ' and in your cloud account' : ''}. Export a JSON backup first if you want to keep a copy.</p>
              <div class="flex justify-end gap-2">
                <button id="btn-cancel-wipe" class="px-4 py-2 rounded-xl bg-subtle border border-line text-ink font-medium">Cancel</button>
                <button id="btn-confirm-wipe" class="px-4 py-2 rounded-xl bg-brand text-white font-semibold">Yes, Delete All</button>
              </div>
            </div>`, () => {
            document.getElementById('btn-cancel-wipe')?.addEventListener('click', closeModal);
            document.getElementById('btn-confirm-wipe')?.addEventListener('click', async () => {
              await App.deleteAllUserData(); closeModal(); showToast('All stored data deleted', 'info'); renderView();
            });
          });
        });
      };
    }
