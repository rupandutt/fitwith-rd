export default function registerSettings(App) {
      App.renderSettings = (main) => {
        const { state, esc, persistDoc, showToast, openModal, closeModal, renderView, DAYS_OF_WEEK } = App;
        const s = state.settings, auto = App.calcAutoTargets(s), u = App.runtime.currentUser;
        const isSignedIn = Boolean(u && !u.isAnonymous);

        main.innerHTML = `
          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div><h2 class="font-display font-bold text-base text-ink">Targets & Auto-Calculated Macros</h2><p class="text-xs text-muted">Set Start Weight, Target Weight & Daily Calories — Protein, Carbs & Fats calculate automatically</p></div>
              <span id="cfg-phase" class="px-3 py-1 rounded-full bg-brand/10 text-brand text-xs font-semibold">${auto.phase} PROTOCOL</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
              <div><label class="text-[11px] text-muted block mb-1">Start Weight (kg)</label><input id="cfg-start" type="number" step="0.1" value="${s.startWeight}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-muted block mb-1">Target Weight (kg)</label><input id="cfg-target" type="number" step="0.1" value="${s.targetWeight}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-muted block mb-1">Daily Calories (kcal)</label><input id="cfg-cal" type="number" step="50" value="${s.dailyCalories}" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-muted block mb-1">Weekly Weigh-In Day</label><select id="cfg-dow" class="field-input w-full px-3 py-2 text-sm">${DAYS_OF_WEEK.map((d, i) => `<option value="${i}" ${Number(s.weighInDay ?? 0) === i ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
              <div><label for="cfg-height" class="text-[11px] text-muted block mb-1">Height (cm)</label><input id="cfg-height" type="number" min="50" max="250" step="0.1" value="${Number(s.heightCm) > 0 ? s.heightCm : ''}" placeholder="e.g., 170" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
            </div>
            <p class="text-[10px] text-muted">Height is used with your latest (or starting) weight to calculate BMI on the Weight screen. BMI is a screening estimate; height alone is not enough to estimate calorie needs.</p>
            <div class="grid grid-cols-3 gap-3 bg-subtle border border-line rounded-xl p-3.5 text-center font-mono">
              <div><div class="text-[10px] text-skyc font-semibold">AUTO PROTEIN</div><div id="cfg-prev-pro" class="text-lg font-bold text-ink mt-0.5">${auto.protein}g</div></div>
              <div><div class="text-[10px] text-amberc font-semibold">AUTO CARBS</div><div id="cfg-prev-carb" class="text-lg font-bold text-ink mt-0.5">${auto.carbs}g</div></div>
              <div><div class="text-[10px] text-brand font-semibold">AUTO FATS</div><div id="cfg-prev-fat" class="text-lg font-bold text-ink mt-0.5">${auto.fat}g</div></div>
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

        const updateLivePreview = () => {
          const preview = App.calcAutoTargets({ startWeight: Number(document.getElementById('cfg-start').value), targetWeight: Number(document.getElementById('cfg-target').value), dailyCalories: Number(document.getElementById('cfg-cal').value) });
          document.getElementById('cfg-prev-pro').textContent = preview.protein + 'g';
          document.getElementById('cfg-prev-carb').textContent = preview.carbs + 'g';
          document.getElementById('cfg-prev-fat').textContent = preview.fat + 'g';
          document.getElementById('cfg-phase').textContent = preview.phase + ' PROTOCOL';
        };
        ['cfg-start', 'cfg-target', 'cfg-cal'].forEach((id) => document.getElementById(id)?.addEventListener('input', updateLivePreview));

        document.getElementById('btn-save-cfg')?.addEventListener('click', async () => {
          const heightValue = document.getElementById('cfg-height').value.trim();
          let heightCm = null;
          if (heightValue !== '') {
            const parsedHeight = Number(heightValue);
            if (!Number.isFinite(parsedHeight) || parsedHeight < 50 || parsedHeight > 250) {
              showToast('Height must be between 50 and 250 cm', 'err');
              return;
            }
            heightCm = Number(parsedHeight.toFixed(1));
          }
          state.settings = {
            ...state.settings,
            startWeight: Number(document.getElementById('cfg-start').value) || 80,
            targetWeight: Number(document.getElementById('cfg-target').value) || 74,
            dailyCalories: Math.max(1200, Number(document.getElementById('cfg-cal').value) || 2100),
            heightCm,
            weighInDay: Number(document.getElementById('cfg-dow').value) || 0,
            waterBottleMl: Math.max(100, Number(document.getElementById('cfg-bml').value) || 750),
            waterGoalBottles: Math.max(1, Number(document.getElementById('cfg-bgoal').value) || 4),
            stepsGoal: Math.max(500, Number(document.getElementById('cfg-steps').value) || 9000),
            sleepGoal: Math.max(4, Number(document.getElementById('cfg-sleep').value) || 7.5),
            modules: { water: document.getElementById('cfg-mod-water').checked, steps: document.getElementById('cfg-mod-steps').checked, sleep: document.getElementById('cfg-mod-sleep').checked },
          };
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
              if (p.settings) state.settings = { ...App.DEFAULT_SETTINGS, ...p.settings };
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
