export default function registerSettings(App) {
      App.renderSettings = (main) => {
        const { state, esc, persistDoc, showToast, openModal, closeModal, renderView, DAYS_OF_WEEK } = App;
        const s = state.settings, auto = App.calcAutoTargets(s), u = App.runtime.currentUser;
        const isSignedIn = Boolean(u && !u.isAnonymous);

        main.innerHTML = `
          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div><h2 class="font-display font-bold text-base text-ink">Your Goal & Auto-Calculated Targets</h2><p class="text-xs text-muted">Your profile and selected goal suggest a calorie and macro plan. You can edit any target.</p></div>
              <span id="cfg-phase" class="px-3 py-1 rounded-full bg-brand/10 text-brand text-xs font-semibold">${auto.phase} PROTOCOL</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
              <div><label for="cfg-start" class="text-[11px] text-muted block mb-1">Current Weight (kg)</label><input id="cfg-start" type="number" min="25" max="350" step="0.1" value="${s.startWeight}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label for="cfg-height" class="text-[11px] text-muted block mb-1">Height (cm)</label><input id="cfg-height" type="number" min="50" max="250" step="0.1" value="${Number(s.heightCm) > 0 ? s.heightCm : ''}" placeholder="e.g., 170" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label for="cfg-age" class="text-[11px] text-muted block mb-1">Age</label><input id="cfg-age" type="number" min="13" max="100" step="1" value="${Number(s.age) > 0 ? s.age : ''}" placeholder="e.g., 30" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label for="cfg-sex" class="text-[11px] text-muted block mb-1">Sex for calorie estimate</label><select id="cfg-sex" class="field-input w-full px-3 py-2 text-sm"><option value="unspecified" ${s.sex === 'unspecified' ? 'selected' : ''}>Prefer not to specify</option><option value="female" ${s.sex === 'female' ? 'selected' : ''}>Female</option><option value="male" ${s.sex === 'male' ? 'selected' : ''}>Male</option></select></div>
              <div><label for="cfg-activity" class="text-[11px] text-muted block mb-1">Activity Level</label><select id="cfg-activity" class="field-input w-full px-3 py-2 text-sm"><option value="sedentary" ${s.activityLevel === 'sedentary' ? 'selected' : ''}>Sedentary</option><option value="light" ${s.activityLevel === 'light' ? 'selected' : ''}>Light · 1–3 days/week</option><option value="moderate" ${s.activityLevel === 'moderate' ? 'selected' : ''}>Moderate · 3–5 days/week</option><option value="very" ${s.activityLevel === 'very' ? 'selected' : ''}>Very active · 6–7 days/week</option><option value="extra" ${s.activityLevel === 'extra' ? 'selected' : ''}>Extra active · physical job</option></select></div>
              <div><label for="cfg-dow" class="text-[11px] text-muted block mb-1">Weekly Weigh-In Day</label><select id="cfg-dow" class="field-input w-full px-3 py-2 text-sm">${DAYS_OF_WEEK.map((d, i) => `<option value="${i}" ${Number(s.weighInDay ?? 0) === i ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
            </div>
            <p class="text-[10px] text-muted">Calorie estimates use the Mifflin–St Jeor equation with age, height, weight, sex (or an average estimate), and activity level. Estimates are for adults; users under 18 should use guidance from a qualified professional. Weigh-in day only sets the weekly check-in.</p>
            <p class="text-[10px] text-muted">Weight-loss targets suggest an initial 10% milestone. Protein suggestions are 1.2 g/kg for option 1 and 1.6 g/kg for options 2–3, based on target weight. Fat is estimated from calories; carbs fill the remaining calories. All targets are editable.</p>
            <div>
              <h3 class="font-display font-bold text-sm text-ink">Choose your goal</h3>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
                ${Object.entries(App.GOAL_PROFILES).map(([id, goal]) => `
                  <label data-goal-card="${id}" class="block cursor-pointer rounded-xl border ${s.goalProfile === id ? 'border-brand bg-brand/5 ring-1 ring-brand/30' : 'border-line bg-card'} p-3 transition">
                    <span class="flex items-start gap-2">
                      <input type="radio" name="cfg-goal" value="${id}" class="accent-brand mt-0.5" ${s.goalProfile === id ? 'checked' : ''} />
                      <span class="text-xs font-semibold text-ink">${App.esc(goal.label)}</span>
                    </span>
                    <span class="block mt-2 rounded-lg bg-subtle px-2.5 py-2 text-[11px] text-muted"><strong class="text-ink">Info:</strong> ${App.esc(goal.info)}</span>
                  </label>
                `).join('')}
              </div>
            </div>
            <p class="text-[10px] text-muted">These are goal preferences, not guaranteed outcomes. A calorie deficit alone does not guarantee muscle loss; resistance training and adequate protein can support muscle retention.</p>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div><label for="cfg-target" class="text-[11px] text-muted block mb-1">Suggested Target Weight (kg)</label><input id="cfg-target" type="number" min="25" max="350" step="0.1" value="${auto.targetWeight}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label for="cfg-cal" class="text-[11px] text-muted block mb-1">Daily Calories (kcal)</label><input id="cfg-cal" type="number" min="1200" max="8000" step="50" value="${auto.calories}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label for="cfg-protein" class="text-[11px] text-muted block mb-1">Protein (g)</label><input id="cfg-protein" type="number" min="0" max="2000" step="1" value="${auto.protein}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label for="cfg-carbs" class="text-[11px] text-muted block mb-1">Carbs (g)</label><input id="cfg-carbs" type="number" min="0" max="2000" step="1" value="${auto.carbs}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label for="cfg-fat" class="text-[11px] text-muted block mb-1">Fat (g)</label><input id="cfg-fat" type="number" min="0" max="2000" step="1" value="${auto.fat}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
            </div>
            <p id="cfg-calc-message" class="text-[10px] text-muted">Suggested targets are editable. Updating profile details or goal refreshes the suggestions; manual changes to a target are saved and used across the app.</p>
            <div class="grid grid-cols-3 gap-3 bg-subtle border border-line rounded-xl p-3.5 text-center font-mono">
              <div><div class="text-[10px] text-skyc font-semibold">PROTEIN TARGET</div><div id="cfg-prev-pro" class="text-lg font-bold text-ink mt-0.5">${auto.protein}g</div></div>
              <div><div class="text-[10px] text-amberc font-semibold">CARBS TARGET</div><div id="cfg-prev-carb" class="text-lg font-bold text-ink mt-0.5">${auto.carbs}g</div></div>
              <div><div class="text-[10px] text-brand font-semibold">FAT TARGET</div><div id="cfg-prev-fat" class="text-lg font-bold text-ink mt-0.5">${auto.fat}g</div></div>
            </div>
          </div>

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

        let targetWeightManual = Boolean(s.targetWeightManual);
        let dailyCaloriesManual = Boolean(s.dailyCaloriesManual);
        let manualMacros = { ...App.DEFAULT_SETTINGS.manualMacros, ...(s.manualMacros || {}) };
        const getFormProfile = () => {
          const heightValue = document.getElementById('cfg-height').value.trim();
          const ageValue = document.getElementById('cfg-age').value.trim();
          return {
            ...s,
            startWeight: Number(document.getElementById('cfg-start').value),
            heightCm: heightValue === '' ? null : Number(heightValue),
            age: ageValue === '' ? null : Number(ageValue),
            sex: document.getElementById('cfg-sex').value,
            activityLevel: document.getElementById('cfg-activity').value,
            goalProfile: document.querySelector('input[name="cfg-goal"]:checked')?.value || s.goalProfile,
          };
        };
        const updateGoalCards = () => {
          document.querySelectorAll('[data-goal-card]').forEach((card) => {
            const selected = card.querySelector('input[name="cfg-goal"]')?.checked;
            card.classList.toggle('border-brand', selected);
            card.classList.toggle('bg-brand/5', selected);
            card.classList.toggle('ring-1', selected);
            card.classList.toggle('ring-brand/30', selected);
            card.classList.toggle('border-line', !selected);
            card.classList.toggle('bg-card', !selected);
          });
        };
        const updateLivePreview = (source = 'target') => {
          const profile = getFormProfile();
          let targetWeight = Number(document.getElementById('cfg-target').value);
          let dailyCalories = Number(document.getElementById('cfg-cal').value);

          if (source === 'profile') {
            const suggestedTarget = App.calcSuggestedTargetWeight(profile);
            if (suggestedTarget !== null) targetWeight = suggestedTarget;
            document.getElementById('cfg-target').value = targetWeight;
            targetWeightManual = false;

            const estimatedCalories = App.estimateDailyCalories(profile);
            if (estimatedCalories !== null) {
              dailyCalories = estimatedCalories;
              dailyCaloriesManual = false;
            } else {
              dailyCaloriesManual = true;
            }
            document.getElementById('cfg-cal').value = dailyCalories;
            manualMacros = { protein: null, carbs: null, fat: null };
            updateGoalCards();
          } else if (source === 'target') {
            targetWeightManual = true;
            manualMacros = { protein: null, carbs: null, fat: null };
          } else if (source === 'calories') {
            dailyCaloriesManual = true;
            manualMacros = { protein: null, carbs: null, fat: null };
          } else if (source.startsWith('macro:')) {
            const key = source.slice(6);
            manualMacros[key] = Number(document.getElementById(`cfg-${key === 'protein' ? 'protein' : key === 'carbs' ? 'carbs' : 'fat'}`).value);
          }

          const preview = App.calcAutoTargets({
            ...profile, targetWeight, dailyCalories, targetWeightManual, dailyCaloriesManual, manualMacros,
          });
          document.getElementById('cfg-prev-pro').textContent = preview.protein + 'g';
          document.getElementById('cfg-prev-carb').textContent = preview.carbs + 'g';
          document.getElementById('cfg-prev-fat').textContent = preview.fat + 'g';
          document.getElementById('cfg-phase').textContent = preview.phase + ' PROTOCOL';
          if (source === 'profile' || source === 'target' || source === 'calories') {
            document.getElementById('cfg-protein').value = preview.protein;
            document.getElementById('cfg-carbs').value = preview.carbs;
            document.getElementById('cfg-fat').value = preview.fat;
          }

          const message = document.getElementById('cfg-calc-message');
          if (Number(profile.age) > 0 && Number(profile.age) < 18) {
            message.textContent = 'Automatic calorie estimates are for adults. Please use a qualified professional’s guidance; your calorie target remains editable.';
          } else if (App.estimateDailyCalories(profile) === null) {
            message.textContent = 'Add a valid adult age, height, weight, and activity level to estimate calories. You can keep or enter a calorie target manually.';
          } else {
            message.textContent = 'Calories use Mifflin–St Jeor with activity level, then a 15% deficit capped at 500 kcal and a 1,200 kcal minimum. Edit any target to suit your needs; this is not medical advice.';
          }
        };
        ['cfg-start', 'cfg-height', 'cfg-age'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => updateLivePreview('profile')));
        ['cfg-sex', 'cfg-activity'].forEach((id) => document.getElementById(id)?.addEventListener('change', () => updateLivePreview('profile')));
        document.querySelectorAll('input[name="cfg-goal"]').forEach((input) => input.addEventListener('change', () => updateLivePreview('profile')));
        document.getElementById('cfg-target')?.addEventListener('input', () => updateLivePreview('target'));
        document.getElementById('cfg-cal')?.addEventListener('input', () => updateLivePreview('calories'));
        ['protein', 'carbs', 'fat'].forEach((key) => document.getElementById(`cfg-${key}`)?.addEventListener('input', () => updateLivePreview(`macro:${key}`)));

        document.getElementById('btn-save-cfg')?.addEventListener('click', async () => {
          const heightValue = document.getElementById('cfg-height').value.trim();
          const ageValue = document.getElementById('cfg-age').value.trim();
          const startWeight = Number(document.getElementById('cfg-start').value);
          const targetWeight = Number(document.getElementById('cfg-target').value);
          const dailyCalories = Number(document.getElementById('cfg-cal').value);
          const age = ageValue === '' ? null : Number(ageValue);
          let heightCm = null;
          if (heightValue !== '') {
            const parsedHeight = Number(heightValue);
            if (!Number.isFinite(parsedHeight) || parsedHeight < 50 || parsedHeight > 250) {
              showToast('Height must be between 50 and 250 cm', 'err');
              return;
            }
            heightCm = Number(parsedHeight.toFixed(1));
          }
          if (!Number.isFinite(startWeight) || startWeight < 25 || startWeight > 350) {
            showToast('Current weight must be between 25 and 350 kg', 'err');
            return;
          }
          if (age !== null && (!Number.isInteger(age) || age < 13 || age > 100)) {
            showToast('Enter an age between 13 and 100', 'err');
            return;
          }
          if (!Number.isFinite(targetWeight) || targetWeight < 25 || targetWeight > 350) {
            showToast('Target weight must be between 25 and 350 kg', 'err');
            return;
          }
          if (!Number.isFinite(dailyCalories) || dailyCalories < 1200 || dailyCalories > 8000) {
            showToast('Daily calories must be between 1,200 and 8,000 kcal', 'err');
            return;
          }
          const macroValues = {};
          for (const [key, id] of [['protein', 'cfg-protein'], ['carbs', 'cfg-carbs'], ['fat', 'cfg-fat']]) {
            const value = Number(document.getElementById(id).value);
            if (!Number.isFinite(value) || value < 0 || value > 2000) {
              showToast(`${key[0].toUpperCase()}${key.slice(1)} must be between 0 and 2,000 g`, 'err');
              return;
            }
            macroValues[key] = Math.round(value);
          }
          const profile = {
            ...state.settings,
            startWeight,
            heightCm,
            age,
            sex: document.getElementById('cfg-sex').value,
            activityLevel: document.getElementById('cfg-activity').value,
            goalProfile: document.querySelector('input[name="cfg-goal"]:checked')?.value || s.goalProfile,
          };
          const hasCalorieEstimate = App.estimateDailyCalories(profile) !== null;
          state.settings = App.normalizeSettings({
            ...state.settings,
            ...profile,
            targetWeight,
            dailyCalories,
            targetWeightManual,
            dailyCaloriesManual: hasCalorieEstimate ? dailyCaloriesManual : true,
            manualMacros: Object.fromEntries(Object.entries(manualMacros).map(([key, value]) => [
              key,
              value !== null && value !== undefined && Number.isFinite(Number(value)) ? macroValues[key] : null,
            ])),
            heightCm,
            weighInDay: Number(document.getElementById('cfg-dow').value) || 0,
            waterBottleMl: Math.max(100, Number(document.getElementById('cfg-bml').value) || 750),
            waterGoalBottles: Math.max(1, Number(document.getElementById('cfg-bgoal').value) || 4),
            stepsGoal: Math.max(500, Number(document.getElementById('cfg-steps').value) || 9000),
            sleepGoal: Math.max(4, Number(document.getElementById('cfg-sleep').value) || 7.5),
            modules: { water: document.getElementById('cfg-mod-water').checked, steps: document.getElementById('cfg-mod-steps').checked, sleep: document.getElementById('cfg-mod-sleep').checked },
          });
          await persistDoc('settings', 'main', state.settings); showToast('Configuration saved', 'ok'); renderView();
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
