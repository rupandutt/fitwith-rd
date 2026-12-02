export default function registerNutrition(App) {
      App.renderNutrition = (main) => {
        const { state, esc, uid, getDayLog, persistDoc, removeDoc, showToast, openModal, closeModal, renderView, MEAL_CATS } = App;
        const dk = state.selectedDate, log = getDayLog(dk), t = App.calcAutoTargets(), d = App.getDaySummary(dk);
        main.innerHTML = `
          <div class="soft-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div><h2 class="font-display font-bold text-base text-ink">Quick Meal Logger</h2><p class="text-xs text-muted">Type what you ate or snap a photo for automatic macro calculation</p></div>
              <span class="font-mono text-xs font-semibold text-ink bg-subtle border border-line px-3 py-1 rounded-full">${d.macros.calories} / ${t.calories} kcal</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <select id="meal-cat" class="field-input sm:col-span-3 px-3 py-2.5 text-sm">${MEAL_CATS.map((c) => `<option>${c}</option>`).join('')}</select>
              <div class="sm:col-span-6 flex items-center gap-2">
                <input id="meal-desc" type="text" placeholder="What did you eat? (e.g., 200g chicken, 150g rice)" class="field-input flex-1 px-3.5 py-2.5 text-sm" />
                <button id="btn-food-cam" type="button" title="Scan food with camera" class="p-2.5 rounded-xl bg-subtle border border-line text-muted hover:text-brand hover:border-brand transition shrink-0">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>
                </button>
              </div>
              <button id="btn-meal-ai" type="button" class="sm:col-span-3 px-4 py-2.5 rounded-xl bg-violetc/15 text-violetc font-semibold text-xs hover:bg-violetc/25 transition">Auto-Calc [AI]</button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div><label class="text-[11px] text-muted block mb-1">Calories (kcal)</label><input id="meal-cal" type="number" min="0" placeholder="0" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-skyc block mb-1">Protein (g)</label><input id="meal-pro" type="number" min="0" placeholder="0" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-amberc block mb-1">Carbs (g)</label><input id="meal-carb" type="number" min="0" placeholder="0" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
              <div><label class="text-[11px] text-brand block mb-1">Fats (g)</label><input id="meal-fat" type="number" min="0" placeholder="0" class="field-input w-full px-3 py-2 font-mono text-sm" /></div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label class="inline-flex items-center gap-2 text-xs text-muted cursor-pointer"><input id="meal-save-fav" type="checkbox" class="rounded accent-brand" /> Save to Favorite Meals</label>
              <button id="btn-add-meal" type="button" class="px-5 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs hover:opacity-90 transition">+ Log Meal</button>
            </div>
          </div>

          <div class="soft-card p-5 space-y-3">
            <div class="flex items-center justify-between"><h3 class="font-display font-bold text-sm text-ink">Favorite Meals (1-Tap Log)</h3><span class="text-xs text-muted">${state.favorites.length} saved</span></div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              ${state.favorites.map((f) => `<div class="bg-subtle border border-line rounded-xl p-3.5 flex items-center justify-between gap-2"><div class="min-w-0"><div class="text-xs font-semibold text-ink truncate">${esc(f.name)}</div><div class="text-[11px] font-mono text-muted mt-0.5">${f.calories} kcal · P:${f.protein} C:${f.carbs} F:${f.fat}</div></div><div class="flex items-center gap-1 shrink-0"><button data-tap-fav="${f.id}" class="px-2.5 py-1.5 rounded-lg bg-brand/10 text-brand text-xs font-semibold hover:bg-brand hover:text-white transition">+ Log</button><button data-del-fav="${f.id}" class="p-1.5 rounded-lg text-muted hover:text-brand transition">×</button></div></div>`).join('') || '<p class="text-xs text-muted">Check "Save to Favorite Meals" when logging to build your 1-tap list.</p>'}
            </div>
          </div>

          <div class="soft-card p-5 space-y-3">
            <h3 class="font-display font-bold text-sm text-ink">Logged Meals (${dk})</h3>
            <div class="divide-y divide-line">
              ${log.meals.length ? log.meals.map((m) => `<div class="py-3 flex items-center justify-between gap-3"><div class="min-w-0"><div class="flex items-center gap-2"><span class="px-2 py-0.5 rounded-md bg-subtle border border-line text-[10px] font-semibold text-muted">${esc(m.category)}</span><span class="text-sm font-medium text-ink truncate">${esc(m.name)}</span></div><div class="text-xs font-mono text-muted mt-1">${m.calories} kcal · <span class="text-skyc">P ${m.protein}g</span> · <span class="text-amberc">C ${m.carbs}g</span> · <span class="text-brand">F ${m.fat}g</span></div></div><button data-del-meal="${m.id}" class="px-2.5 py-1 rounded-lg text-xs text-muted hover:text-brand hover:bg-brand/10 transition">Remove</button></div>`).join('') : '<p class="text-xs text-muted py-4 text-center">No meals logged for this date yet.</p>'}
            </div>
          </div>
        `;

        document.getElementById('btn-meal-ai')?.addEventListener('click', async (e) => {
          const desc = document.getElementById('meal-desc').value.trim(); if (!desc) return showToast('Enter a meal description first', 'err');
          const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Calculating...';
          const res = await App.estimateMacrosAI(desc);
          document.getElementById('meal-cal').value = res.calories; document.getElementById('meal-pro').value = res.protein;
          document.getElementById('meal-carb').value = res.carbs; document.getElementById('meal-fat').value = res.fat;
          btn.disabled = false; btn.textContent = 'Auto-Calc [AI]'; showToast(`Macros estimated (${res.source})`, 'ok');
        });

        document.getElementById('btn-food-cam')?.addEventListener('click', () => {
          openModal('Food Photo Scanner (AI Vision)', `
            <div class="space-y-4">
              <div class="relative rounded-xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center"><video id="cam-video" autoplay playsinline class="w-full h-full object-cover hidden"></video><img id="cam-preview" class="w-full h-full object-cover hidden" /><div id="cam-placeholder" class="text-xs text-slate-400 text-center p-4">Start your camera or upload a photo of your meal</div></div>
              <div class="flex flex-wrap gap-2">
                <button id="btn-start-cam" type="button" class="flex-1 py-2.5 rounded-xl bg-subtle border border-line text-xs font-semibold text-ink hover:border-brand transition">Open Live Camera</button>
                <button id="btn-snap-cam" type="button" class="hidden flex-1 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold">Capture & Analyze</button>
                <label class="flex-1 py-2.5 rounded-xl bg-skyc/15 text-skyc text-xs font-semibold text-center cursor-pointer hover:bg-skyc/25 transition">Upload Food Photo<input id="inp-food-file" type="file" accept="image/*" capture="environment" class="hidden" /></label>
              </div>
              <div id="cam-status" class="text-xs text-muted text-center"></div>
            </div>`, () => {
            const video = document.getElementById('cam-video'), img = document.getElementById('cam-preview'), ph = document.getElementById('cam-placeholder'), st = document.getElementById('cam-status'), snapBtn = document.getElementById('btn-snap-cam');
            const analyzeBase64 = async (b64, mime) => {
              st.textContent = 'Analyzing food photo with Gemini Vision...';
              const res = await App.estimateMealFromPhotoAI(b64, mime);
              if (!res) { st.textContent = 'Vision AI unavailable right now — type the meal name to use local estimator.'; return; }
              document.getElementById('meal-desc').value = res.mealName || 'Scanned Meal';
              document.getElementById('meal-cal').value = res.calories || 0; document.getElementById('meal-pro').value = res.protein || 0;
              document.getElementById('meal-carb').value = res.carbs || 0; document.getElementById('meal-fat').value = res.fat || 0;
              closeModal(); showToast(`Scanned: ${res.mealName} (${res.calories} kcal)`, 'ok');
            };
            document.getElementById('btn-start-cam')?.addEventListener('click', async () => {
              try { App.runtime.activeStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); video.srcObject = App.runtime.activeStream; video.classList.remove('hidden'); ph.classList.add('hidden'); snapBtn.classList.remove('hidden'); }
              catch { st.textContent = 'Camera access denied — use Upload Food Photo instead.'; }
            });
            snapBtn?.addEventListener('click', () => {
              const c = document.createElement('canvas'); c.width = video.videoWidth || 640; c.height = video.videoHeight || 480;
              c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); const dataUrl = c.toDataURL('image/jpeg', 0.8);
              img.src = dataUrl; img.classList.remove('hidden'); video.classList.add('hidden'); analyzeBase64(dataUrl.split(',')[1], 'image/jpeg');
            });
            document.getElementById('inp-food-file')?.addEventListener('change', (ev) => {
              const file = ev.target.files?.[0]; if (!file) return;
              const reader = new FileReader(); reader.onload = () => { img.src = reader.result; img.classList.remove('hidden'); ph.classList.add('hidden'); analyzeBase64(String(reader.result).split(',')[1], file.type || 'image/jpeg'); }; reader.readAsDataURL(file);
            });
          });
        });

        document.getElementById('btn-add-meal')?.addEventListener('click', async () => {
          const name = document.getElementById('meal-desc').value.trim(); if (!name) return showToast('Enter what you ate', 'err');
          let cal = Number(document.getElementById('meal-cal').value) || 0, pro = Number(document.getElementById('meal-pro').value) || 0, carb = Number(document.getElementById('meal-carb').value) || 0, fat = Number(document.getElementById('meal-fat').value) || 0;
          if (!cal && !pro && !carb && !fat) { const est = App.estimateMacrosLocal(name); cal = est.calories; pro = est.protein; carb = est.carbs; fat = est.fat; }
          const meal = { id: uid('meal'), category: document.getElementById('meal-cat').value, name, calories: cal, protein: pro, carbs: carb, fat };
          log.meals.push(meal); await persistDoc('dailyLogs', dk, log);
          if (document.getElementById('meal-save-fav').checked) { const fav = { ...meal, id: uid('fav') }; state.favorites.push(fav); await persistDoc('favorites', fav.id, fav); }
          showToast('Meal logged', 'ok'); renderView();
        });
        document.querySelectorAll('[data-tap-fav]').forEach((b) => b.addEventListener('click', async () => { const fav = state.favorites.find((f) => f.id === b.dataset.tapFav); if (!fav) return; log.meals.push({ ...fav, id: uid('meal') }); await persistDoc('dailyLogs', dk, log); showToast(`Logged ${fav.name}`, 'ok'); renderView(); }));
        document.querySelectorAll('[data-del-fav]').forEach((b) => b.addEventListener('click', async () => { state.favorites = state.favorites.filter((f) => f.id !== b.dataset.delFav); await removeDoc('favorites', b.dataset.delFav); renderView(); }));
        document.querySelectorAll('[data-del-meal]').forEach((b) => b.addEventListener('click', async () => { log.meals = log.meals.filter((m) => m.id !== b.dataset.delMeal); await persistDoc('dailyLogs', dk, log); renderView(); }));
      };
    }
