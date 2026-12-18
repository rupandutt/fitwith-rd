// FitWith_RD — Nutrition Logger & Meal Photo AI
export function registerNutrition(App) {
  const isMobileDevice = () =>
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);

  const persistDay = (dk, day) => {
    App.saveLocal();
    if (typeof App.persistDoc === 'function') App.persistDoc('dailyLogs', dk, day);
  };

  const localTime = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  const roundMacro = (value) => Math.max(0, Math.round(App.toNum(value, 0)));

  const renderNutrition = (main) => {
    const { state, esc, showToast } = App;
    const dk = state.selectedDate;
    const day = App.getDayLog(dk);
    const targets = App.calcAutoTargets();
    let mealPhoto = '';
    let mealPhotoForAI = null;
    let mealPhotoRequest = 0;

    const totals = day.meals.reduce(
      (acc, m) => ({
        calories: acc.calories + (Number(m.calories) || 0),
        protein: acc.protein + (Number(m.protein) || 0),
        carbs: acc.carbs + (Number(m.carbs) || 0),
        fat: acc.fat + (Number(m.fat) || 0),
        fiber: acc.fiber + (Number(m.fiber) || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
    );

    const pct = (val, goal) => Math.min(100, Math.round(((val || 0) / Math.max(1, goal || 1)) * 100));
    const remCal = targets.calories - totals.calories;
    const mobile = isMobileDevice();

    main.innerHTML = `
      <div class="space-y-5">
        <!-- Macro Progress Summary -->
        <div class="soft-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-[11px] font-semibold uppercase tracking-wider text-muted">Daily Nutrition & Auto-Macros</div>
              <div class="font-display text-2xl font-extrabold mt-0.5">
                ${totals.calories} <span class="text-sm font-medium text-muted">/ ${targets.calories} kcal</span>
              </div>
            </div>
            <div class="text-xs font-semibold px-3 py-1.5 rounded-full ${remCal >= 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'}">
              ${remCal >= 0 ? `${remCal} kcal left` : `${Math.abs(remCal)} kcal over`}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-[11px] text-muted">Daily totals · targets adapt to your plan</p>
            <div class="inline-flex rounded-lg bg-subtle p-1" role="group" aria-label="Nutrition progress mode">
              <button id="nutrition-consumed" type="button" aria-pressed="${state.nutritionMode === 'consumed'}" class="rounded-md px-2.5 py-1 text-[11px] font-semibold ${state.nutritionMode === 'consumed' ? 'bg-card text-ink shadow-sm' : 'text-muted'}">Consumed</button>
              <button id="nutrition-remaining" type="button" aria-pressed="${state.nutritionMode === 'remaining'}" class="rounded-md px-2.5 py-1 text-[11px] font-semibold ${state.nutritionMode === 'remaining' ? 'bg-card text-ink shadow-sm' : 'text-muted'}">Remaining</button>
            </div>
          </div>
          <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
            ${[
              ['Protein', totals.protein, targets.protein, 'text-skyc', 'bg-skyc'],
              ['Carbs', totals.carbs, targets.carbs, 'text-amberc', 'bg-amberc'],
              ['Fat', totals.fat, targets.fat, 'text-violetc', 'bg-violetc'],
              ['Fiber', totals.fiber, targets.fiber, 'text-mint', 'bg-mint'],
            ].map(([label, consumed, goal, textColor, barColor]) => {
              const value = state.nutritionMode === 'remaining' ? Math.max(0, goal - consumed) : consumed;
              const shown = state.nutritionMode === 'remaining' ? `${value}g left` : `${consumed} / ${goal}g`;
              return `<div class="p-3 rounded-xl bg-subtle border border-line">
              <div class="flex justify-between text-xs font-semibold mb-1.5">
                <span class="${textColor}">${label}</span>
                <span>${shown}</span>
              </div>
              <div class="h-2 rounded-full bg-card overflow-hidden">
                <div class="h-full ${barColor} rounded-full transition-all" style="width:${pct(value, goal)}%"></div>
              </div>
            </div>`;
            }).join('')}
            <div class="p-3 rounded-xl bg-subtle border border-line">
              <div class="flex justify-between text-xs font-semibold mb-1.5">
                <span class="text-skyc">Calories</span>
                <span>${state.nutritionMode === 'remaining' ? `${Math.max(0, remCal)} kcal left` : `${totals.calories} / ${targets.calories} kcal`}</span>
              </div>
              <div class="h-2 rounded-full bg-card overflow-hidden">
                <div class="h-full ${totals.calories > targets.calories ? 'bg-amberc' : 'bg-skyc'} rounded-full transition-all" style="width:${pct(state.nutritionMode === 'remaining' ? Math.max(0, remCal) : totals.calories, targets.calories)}%"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Add Meal Form -->
        <div class="soft-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="font-display font-bold text-sm">Log a Meal</h3>
            <div class="flex flex-wrap justify-end gap-1.5">
              <button id="btn-ai-macros" type="button" class="px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500 hover:text-white text-xs font-semibold transition">✨ AI Estimate</button>
              <button id="btn-quick-add" type="button" class="px-3 py-1.5 rounded-xl bg-brand text-white text-xs font-semibold">Quick Add</button>
              <button id="btn-barcode" type="button" class="px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs font-semibold">Barcode</button>
              <button id="btn-recipe-builder" type="button" class="px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs font-semibold">Build Recipe</button>
              <button id="btn-copy-yesterday" type="button" class="px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs font-semibold">Copy Yesterday</button>
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div class="md:col-span-3">
              <label class="block text-[11px] font-semibold text-muted mb-1">Category</label>
              <select id="meal-cat" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <option>Breakfast</option>
                <option>Lunch</option>
                <option>Dinner</option>
                <option>Snack</option>
              </select>
            </div>
            <div class="md:col-span-9">
              <label class="block text-[11px] font-semibold text-muted mb-1">Meal Description</label>
              <input id="meal-name" type="text" placeholder="e.g., 200g grilled chicken breast, 150g cooked rice, salad" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div class="md:col-span-3">
              <label class="block text-[11px] font-semibold text-muted mb-1">Calories (kcal)</label>
              <input id="meal-cal" type="number" min="0" inputmode="numeric" placeholder="0" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div class="md:col-span-3">
              <label class="block text-[11px] font-semibold text-muted mb-1">Protein (g)</label>
              <input id="meal-pro" type="number" min="0" inputmode="numeric" placeholder="0" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div class="md:col-span-3">
              <label class="block text-[11px] font-semibold text-muted mb-1">Carbs (g)</label>
              <input id="meal-carb" type="number" min="0" inputmode="numeric" placeholder="0" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div class="md:col-span-3">
              <label class="block text-[11px] font-semibold text-muted mb-1">Fat (g)</label>
              <input id="meal-fat" type="number" min="0" inputmode="numeric" placeholder="0" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div class="md:col-span-3">
              <label class="block text-[11px] font-semibold text-muted mb-1">Fiber (g)</label>
              <input id="meal-fiber" type="number" min="0" inputmode="decimal" placeholder="0" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
            <div class="md:col-span-3">
              <label class="block text-[11px] font-semibold text-muted mb-1">Time</label>
              <input id="meal-time" type="time" value="${localTime()}" class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </div>
          </div>
          <div class="space-y-3">
            <div>
              <label for="meal-note" class="block text-[11px] font-semibold text-muted mb-1">Additional details <span class="font-normal">(optional)</span></label>
              <textarea id="meal-note" maxlength="500" rows="2" placeholder="Add ingredients, preparation details, or a note..." class="w-full rounded-xl px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 resize-y"></textarea>
            </div>
            <div>
              <div class="flex flex-wrap gap-2">
                <label for="meal-photo-input" class="inline-flex cursor-pointer items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                  <span>🖼️</span><span>Add a photo <span class="font-normal text-muted">(optional)</span></span>
                  <input id="meal-photo-input" type="file" accept="image/*" class="sr-only" />
                </label>
                <button id="btn-meal-camera" type="button" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                  <span>📷</span><span>Live AI Camera</span>
                </button>
                <input id="meal-camera-input" type="file" accept="image/*" capture="environment" class="sr-only" />
              </div>
              <div id="meal-photo-preview" class="hidden mt-2 flex items-center gap-3 p-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <img id="meal-photo-preview-img" alt="Meal attachment preview" class="w-16 h-16 rounded-lg object-cover shrink-0 border border-black/10" />
                <span id="meal-photo-status" class="text-xs text-muted flex-1">Photo attached. Click Auto-Calc AI to estimate the description and macros.</span>
                <button id="btn-remove-meal-photo" type="button" class="px-2 py-1 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 rounded-lg">Remove</button>
              </div>
              <p class="text-[11px] text-muted mt-2">Photo-based nutrition is an estimate; review portions, ingredients, and cooking oils before logging.</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button id="btn-add-meal" type="button" class="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold shadow-sm hover:opacity-95 transition">+ Log Meal</button>
            <button id="btn-save-fav" type="button" class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition">★ Save as Favorite</button>
            <button id="btn-clear-meal" type="button" class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition">Clear</button>
          </div>
        </div>

        <!-- 1-Tap Favorites -->
        ${state.favorites?.length ? `
          <div class="soft-card p-5 space-y-3">
            <div class="text-xs font-bold uppercase tracking-wider text-muted">1-Tap Favorites</div>
            <div class="flex flex-wrap gap-2">
              ${state.favorites.map((f) => `
                <div class="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pl-3 pr-1.5 py-1.5 text-xs">
                  <button type="button" data-fav-add="${esc(f.id)}" class="font-semibold hover:text-brand transition text-left">
                    ${esc(f.name)} <span class="text-muted font-normal">(${f.calories} kcal · ${f.protein}g P)</span>
                  </button>
                  <button type="button" data-fav-del="${esc(f.id)}" class="w-5 h-5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500 text-muted font-bold">×</button>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Logged Meals List -->
        <div class="soft-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="font-display font-bold text-sm">Logged Meals (${day.meals.length})</h3>
            <span class="text-xs text-muted">${esc(dk)} · chronological</span>
          </div>
          ${day.meals.length ? `
            <div class="space-y-4">
              ${Array.from(new Set(day.meals.map((meal) => meal.category || 'Meal'))).map((category) => `
                <section class="space-y-1">
                  <div class="flex items-center justify-between border-b border-line pb-2">
                    <h4 class="text-xs font-bold uppercase tracking-wider text-muted">${esc(category)}</h4>
                    <button type="button" data-copy-meal-slot="${esc(category)}" class="text-[11px] font-semibold text-brand hover:underline">Copy yesterday's ${esc(category)}</button>
                  </div>
                  ${day.meals.filter((meal) => (meal.category || 'Meal') === category)
                    .slice().sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
                    .map((m) => `
                <div class="py-3 flex items-center justify-between gap-3 border-b border-line last:border-0">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-subtle text-muted">${esc(m.time || 'Time n/a')}</span>
                      <span class="font-semibold text-sm truncate">${esc(m.name)}</span>
                    </div>
                    <div class="text-xs text-muted mt-1">
                      <strong class="text-ink">${m.calories} kcal</strong> · P ${m.protein}g · C ${m.carbs}g · F ${m.fat}g · Fiber ${Number(m.fiber) || 0}g
                    </div>
                    ${m.note ? `<p class="text-xs text-muted mt-2 whitespace-pre-wrap break-words">${esc(m.note)}</p>` : ''}
                    ${typeof m.photo === 'string' && /^data:image\/(?:jpeg|png|webp|gif|heic|heif|avif);base64,/i.test(m.photo) ? `<img src="${esc(m.photo)}" alt="Photo of ${esc(m.name)}" class="mt-2 w-24 h-24 rounded-xl object-cover border border-slate-200 dark:border-slate-700" loading="lazy" />` : ''}
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" data-meal-duplicate="${esc(m.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-muted hover:bg-slate-100 dark:hover:bg-slate-800 transition">+1</button>
                  <button type="button" data-meal-del="${esc(m.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition">Delete</button>
                  </div>
                </div>
              `).join('')}
                </section>
              `).join('')}
            </div>
          ` : `<p class="text-xs text-muted py-4 text-center">No meals logged for ${esc(dk)} yet. Add a meal photo, pick a favorite, or enter a meal above.</p>`}
        </div>
      </div>
    `;

    const prepareMealPhoto = async (file) => {
      const requestId = ++mealPhotoRequest;
      mealPhoto = '';
      mealPhotoForAI = null;
      const preview = document.getElementById('meal-photo-preview');
      const previewImage = document.getElementById('meal-photo-preview-img');
      const status = document.getElementById('meal-photo-status');
      const addMealButton = document.getElementById('btn-add-meal');
      preview?.classList.remove('hidden');
      previewImage?.removeAttribute('src');
      if (status) status.textContent = 'Preparing photo...';
      addMealButton.disabled = true;
      addMealButton.textContent = 'Preparing photo...';

      try {
        const aiImage = await App.compressImageFile(file, 1024, 0.76);
        let attachment = null;
        for (const [maxDim, quality] of [[512, 0.62], [384, 0.55], [256, 0.48]]) {
          attachment = await App.compressImageFile(file, maxDim, quality);
          if (attachment.sizeKb <= 96) break;
        }
        if (!attachment || attachment.sizeKb > 96) {
          throw new Error('Could not prepare a small photo attachment. Choose a smaller image or convert it to JPEG.');
        }
        if (requestId !== mealPhotoRequest) return;
        mealPhoto = attachment.previewUrl;
        mealPhotoForAI = { base64: aiImage.base64, mimeType: aiImage.mimeType };
        if (previewImage) previewImage.src = mealPhoto;
        if (status) status.textContent = 'Photo ready. Click Auto-Calc AI to estimate the description and macros.';
      } catch (err) {
        if (requestId === mealPhotoRequest) {
          preview?.classList.add('hidden');
          showToast(err?.message || 'Could not prepare photo attachment', 'err');
        }
      } finally {
        if (requestId === mealPhotoRequest) {
          addMealButton.disabled = false;
          addMealButton.textContent = '+ Log Meal';
        }
      }
    };

    const handleMealPhotoInput = async (e) => {
      const input = e.currentTarget;
      const file = input.files?.[0];
      if (!file) return;
      try {
        await prepareMealPhoto(file);
      } finally {
        input.value = '';
      }
    };

    document.getElementById('meal-photo-input')?.addEventListener('change', handleMealPhotoInput);
    document.getElementById('meal-camera-input')?.addEventListener('change', handleMealPhotoInput);

    const clearMealPhoto = () => {
      mealPhotoRequest++;
      mealPhoto = '';
      mealPhotoForAI = null;
      ['meal-photo-input', 'meal-camera-input'].forEach((id) => {
        const input = document.getElementById(id);
        if (input) input.value = '';
      });
      document.getElementById('meal-photo-preview')?.classList.add('hidden');
      document.getElementById('meal-photo-preview-img')?.removeAttribute('src');
      const status = document.getElementById('meal-photo-status');
      if (status) status.textContent = 'Photo attached. Click Auto-Calc AI to estimate the description and macros.';
      const addMealButton = document.getElementById('btn-add-meal');
      addMealButton.disabled = false;
      addMealButton.textContent = '+ Log Meal';
    };

    document.getElementById('btn-remove-meal-photo')?.addEventListener('click', clearMealPhoto);

    document.getElementById('btn-meal-camera')?.addEventListener('click', async () => {
      if (mobile) {
        document.getElementById('meal-camera-input')?.click();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast('Live camera is unavailable. Choose a photo instead.', 'err');
        document.getElementById('meal-photo-input')?.click();
        return;
      }
      let stream = null;
      const stopStream = () => {
        if (stream) {
          stream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
          stream = null;
        }
      };
      App.openModal(
        'Live AI Camera',
        `<div class="space-y-3">
          <div class="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
            <video id="cam-live-video" autoplay playsinline muted class="w-full h-full object-cover"></video>
            <div id="cam-live-msg" class="absolute text-xs text-white/80">Starting camera...</div>
          </div>
          <div class="flex flex-wrap justify-between items-center gap-2">
            <button id="btn-cam-fallback-upload" type="button" class="text-xs font-semibold text-muted hover:text-brand">Upload photo instead</button>
            <div class="flex gap-2">
              <button id="btn-cam-cancel" type="button" class="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold">Cancel</button>
              <button id="btn-cam-capture" type="button" class="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold">Capture Photo</button>
            </div>
          </div>
        </div>`
      );
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
          audio: false,
        });
        const video = document.getElementById('cam-live-video');
        const msg = document.getElementById('cam-live-msg');
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        if (msg) msg.classList.add('hidden');
      } catch {
        stopStream();
        const msg = document.getElementById('cam-live-msg');
        if (msg) msg.textContent = 'Camera unavailable. Click "Upload photo instead" below.';
      }

      document.getElementById('btn-cam-cancel')?.addEventListener('click', () => { stopStream(); App.closeModal(); });
      document.getElementById('btn-cam-fallback-upload')?.addEventListener('click', () => {
        stopStream();
        App.closeModal();
        document.getElementById('meal-photo-input')?.click();
      });
      document.getElementById('btn-cam-capture')?.addEventListener('click', async () => {
        const video = document.getElementById('cam-live-video');
        if (!video || !video.videoWidth) return showToast('Camera is not ready yet', 'err');
        try {
          const scale = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
          if (!blob) throw new Error('Could not capture a photo from the camera');
          const file = new File([blob], 'live-camera-meal.jpg', { type: 'image/jpeg' });
          stopStream();
          App.closeModal();
          await prepareMealPhoto(file);
        } catch (err) {
          showToast(err?.message || 'Could not capture a photo from the camera', 'err');
        }
      });
    });

    // Analyze the selected photo, or estimate macros from the meal description.
    document.getElementById('btn-ai-macros')?.addEventListener('click', async (e) => {
      const nameInput = document.getElementById('meal-name');
      const name = nameInput?.value.trim() || '';
      const note = document.getElementById('meal-note')?.value.trim() || '';
      const photo = mealPhotoForAI;
      if (!photo && !name) return showToast('Add a photo or enter a meal description first', 'err');
      const btn = e.currentTarget;
      const requestId = mealPhotoRequest;
      btn.disabled = true;
      btn.textContent = photo ? 'Analyzing Photo...' : 'Calculating...';
      try {
        if (photo) {
          const context = [name, note].filter(Boolean).join('\n');
          const res = await App.analyzeFoodImageAI(photo.base64, photo.mimeType, context);
          if (requestId !== mealPhotoRequest) return;
          nameInput.value = res.name;
          document.getElementById('meal-cal').value = res.calories;
          document.getElementById('meal-pro').value = res.protein;
          document.getElementById('meal-carb').value = res.carbs;
          document.getElementById('meal-fat').value = res.fat;
          document.getElementById('meal-fiber').value = res.fiber ?? '';
          const status = document.getElementById('meal-photo-status');
          if (status) status.textContent = `AI estimate: ${res.calories} kcal · P ${res.protein}g · C ${res.carbs}g · F ${res.fat}g · Fiber ${res.fiber ?? 0}g. Review portions and ingredients before logging.`;
          showToast('Photo estimate ready. Review the description and macros before logging.', 'ok');
        } else {
          const res = await App.estimateMealMacrosAI(name);
          if (requestId !== mealPhotoRequest) return;
          document.getElementById('meal-cal').value = res.calories;
          document.getElementById('meal-pro').value = res.protein;
          document.getElementById('meal-carb').value = res.carbs;
          document.getElementById('meal-fat').value = res.fat;
          document.getElementById('meal-fiber').value = res.fiber ?? '';
          if (res.source === 'AI') showToast('Macros calculated by Gemini AI', 'ok');
          else showToast(res.error === 'AUTH_REQUIRED' ? 'Used local estimate (Sign In for Gemini AI)' : `Local estimate (${res.error || 'offline'})`, 'ok');
        }
      } catch (err) {
        if (requestId !== mealPhotoRequest) return;
        const code = err?.message || 'Unknown error';
        let msg = code;
        if (code === 'AUTH_REQUIRED') msg = 'Sign In under Settings first to use AI photo estimates';
        else if (code === 'RATE_LIMIT') msg = 'Daily AI limit reached — enter macros manually';
        else if (code === 'IMAGE_TOO_LARGE') msg = 'Photo too large (>3.8 MB) — choose a smaller image';
        if (photo) {
          const status = document.getElementById('meal-photo-status');
          if (status) status.textContent = `AI estimate failed: ${msg}. Your photo is still attached; you can retry or enter macros manually.`;
        }
        showToast(msg, 'err');
      } finally {
        btn.disabled = false;
        btn.textContent = '✨ Auto-Calc [AI]';
      }
    });

    const addMeal = (input, photo = '') => {
      const name = String(input.name || '').trim();
      if (!name) return showToast('Enter a meal name', 'err');
      const meal = {
        id: App.uid('meal'),
        category: input.category || 'Meal',
        name,
        note: String(input.note || ''),
        ...(photo ? { photo } : {}),
        calories: roundMacro(input.calories),
        protein: roundMacro(input.protein),
        carbs: roundMacro(input.carbs),
        fat: roundMacro(input.fat),
        fiber: roundMacro(input.fiber),
        time: /^\d{2}:\d{2}$/.test(input.time) ? input.time : localTime(),
      };
      day.meals.unshift(meal);
      persistDay(dk, day);
      showToast(`Logged ${meal.name}`, 'ok');
      App.renderView();
      return true;
    };

    const readMealForm = () => ({
      category: document.getElementById('meal-cat')?.value || 'Meal',
      name: document.getElementById('meal-name')?.value || '',
      note: document.getElementById('meal-note')?.value || '',
      calories: document.getElementById('meal-cal')?.value,
      protein: document.getElementById('meal-pro')?.value,
      carbs: document.getElementById('meal-carb')?.value,
      fat: document.getElementById('meal-fat')?.value,
      fiber: document.getElementById('meal-fiber')?.value,
      time: document.getElementById('meal-time')?.value,
    });

    document.getElementById('nutrition-consumed')?.addEventListener('click', () => { state.nutritionMode = 'consumed'; App.renderView(); });
    document.getElementById('nutrition-remaining')?.addEventListener('click', () => { state.nutritionMode = 'remaining'; App.renderView(); });
    document.getElementById('btn-add-meal')?.addEventListener('click', () => addMeal(readMealForm(), mealPhoto));

    document.getElementById('btn-quick-add')?.addEventListener('click', () => {
      App.openModal('Quick Add Nutrition', `
        <form id="quick-add-form" class="space-y-4">
          <label class="block text-xs font-semibold text-muted">Meal name<input id="quick-name" required maxlength="120" class="field-input mt-1 w-full px-3 py-2 text-sm" placeholder="e.g. Protein shake" /></label>
          <div class="grid grid-cols-2 gap-3">
            <label class="text-xs font-semibold text-muted">Calories<input id="quick-cal" type="number" min="0" step="1" value="0" class="field-input mt-1 w-full px-3 py-2" /></label>
            <label class="text-xs font-semibold text-muted">Protein (g)<input id="quick-pro" type="number" min="0" step="1" value="0" class="field-input mt-1 w-full px-3 py-2" /></label>
            <label class="text-xs font-semibold text-muted">Carbs (g)<input id="quick-carb" type="number" min="0" step="1" value="0" class="field-input mt-1 w-full px-3 py-2" /></label>
            <label class="text-xs font-semibold text-muted">Fat (g)<input id="quick-fat" type="number" min="0" step="1" value="0" class="field-input mt-1 w-full px-3 py-2" /></label>
            <label class="text-xs font-semibold text-muted">Fiber (g)<input id="quick-fiber" type="number" min="0" step="1" value="0" class="field-input mt-1 w-full px-3 py-2" /></label>
            <label class="text-xs font-semibold text-muted">Meal slot<select id="quick-category" class="field-input mt-1 w-full px-3 py-2">${App.MEAL_CATS.map((category) => `<option>${esc(category)}</option>`).join('')}</select></label>
          </div>
          <button type="submit" class="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">Add to ${esc(dk)}</button>
        </form>
      `, () => {
        const form = document.getElementById('quick-add-form');
        form?.addEventListener('submit', (event) => {
          event.preventDefault();
          const success = addMeal({
            name: document.getElementById('quick-name').value,
            calories: document.getElementById('quick-cal').value,
            protein: document.getElementById('quick-pro').value,
            carbs: document.getElementById('quick-carb').value,
            fat: document.getElementById('quick-fat').value,
            fiber: document.getElementById('quick-fiber').value,
            category: document.getElementById('quick-category').value,
            time: localTime(),
          });
          if (success) App.closeModal();
        });
        document.getElementById('quick-name')?.focus();
      });
    });

    document.getElementById('btn-copy-yesterday')?.addEventListener('click', () => {
      const sourceDate = App.shiftDateKey(dk, -1);
      const sourceMeals = App.state.dailyLogs[sourceDate]?.meals || [];
      if (!sourceMeals.length) return showToast(`No meals to copy from ${sourceDate}`, 'info');
      sourceMeals.forEach((meal) => {
        const { photo, id, ...copy } = meal;
        day.meals.unshift({ ...copy, id: App.uid('meal') });
      });
      persistDay(dk, day);
      showToast(`Copied ${sourceMeals.length} meals from yesterday (photos were not copied)`, 'ok');
      App.renderView();
    });

    main.querySelectorAll('[data-copy-meal-slot]').forEach((button) => {
      button.addEventListener('click', () => {
        const category = button.dataset.copyMealSlot;
        const sourceDate = App.shiftDateKey(dk, -1);
        const sourceMeals = (App.state.dailyLogs[sourceDate]?.meals || []).filter((meal) => (meal.category || 'Meal') === category);
        if (!sourceMeals.length) return showToast(`No ${category} meals to copy from yesterday`, 'info');
        sourceMeals.forEach((meal) => {
          const { photo, id, ...copy } = meal;
          day.meals.unshift({ ...copy, id: App.uid('meal') });
        });
        persistDay(dk, day);
        showToast(`Copied ${sourceMeals.length} ${category} meal${sourceMeals.length === 1 ? '' : 's'}`, 'ok');
        App.renderView();
      });
    });

    document.getElementById('btn-recipe-builder')?.addEventListener('click', () => {
      App.openModal('Build a Recipe or Multi-Ingredient Meal', `
        <div class="space-y-3">
          <p class="text-xs text-muted">Add each ingredient's nutrition for the quantity used. Values are divided by servings before logging.</p>
          <label class="block text-xs font-semibold text-muted">Recipe name<input id="recipe-name" maxlength="120" class="field-input mt-1 w-full px-3 py-2" placeholder="e.g. Chicken rice bowl" /></label>
          <label class="block text-xs font-semibold text-muted">Servings<input id="recipe-servings" type="number" min="1" max="50" value="1" class="field-input mt-1 w-full px-3 py-2" /></label>
          <div id="recipe-ingredients" class="space-y-3"></div>
          <div class="flex flex-wrap gap-2">
            <button id="recipe-add-ingredient" type="button" class="rounded-xl border border-line px-3 py-2 text-xs font-semibold">+ Ingredient</button>
            <button id="recipe-save" type="button" class="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white">Add per serving</button>
          </div>
        </div>
      `, () => {
        const list = document.getElementById('recipe-ingredients');
        const appendIngredient = () => {
          const row = document.createElement('div');
          row.className = 'rounded-xl border border-line bg-subtle p-3 space-y-2';
          row.innerHTML = `<div class="flex gap-2"><input data-recipe-name maxlength="80" aria-label="Ingredient name" class="field-input min-w-0 flex-1 px-2.5 py-2 text-xs" placeholder="Ingredient and quantity" /><button type="button" data-remove-ingredient aria-label="Remove ingredient" class="rounded-lg px-2 text-brand">×</button></div><div class="grid grid-cols-5 gap-2">${[['Calories','cal'],['Protein','pro'],['Carbs','carb'],['Fat','fat'],['Fiber','fiber']].map(([label,key]) => `<label class="text-[10px] text-muted">${label}<input data-recipe-${key} type="number" min="0" step="0.1" value="0" class="field-input mt-1 w-full px-2 py-1.5 text-xs" /></label>`).join('')}</div>`;
          row.querySelector('[data-remove-ingredient]').addEventListener('click', () => {
            if (list.children.length <= 1) return showToast('Keep at least one ingredient', 'info');
            row.remove();
          });
          list.appendChild(row);
        };
        appendIngredient();
        document.getElementById('recipe-add-ingredient')?.addEventListener('click', appendIngredient);
        document.getElementById('recipe-save')?.addEventListener('click', () => {
          const ingredients = Array.from(list.querySelectorAll(':scope > div'));
          const name = document.getElementById('recipe-name').value.trim();
          const servings = Number(document.getElementById('recipe-servings').value);
          if (!name || !ingredients.some((row) => row.querySelector('[data-recipe-name]').value.trim())) return showToast('Enter a recipe name and at least one ingredient', 'err');
          if (!Number.isInteger(servings) || servings < 1 || servings > 50) return showToast('Servings must be a whole number from 1 to 50', 'err');
          const sum = (key) => ingredients.reduce((total, row) => total + Math.max(0, App.toNum(row.querySelector(`[data-recipe-${key}]`).value, 0)), 0) / servings;
          const success = addMeal({
            name, category: 'Meal', time: localTime(),
            calories: sum('cal'), protein: sum('pro'), carbs: sum('carb'), fat: sum('fat'), fiber: sum('fiber'),
            note: `${servings} serving${servings === 1 ? '' : 's'} · ${ingredients.map((row) => row.querySelector('[data-recipe-name]').value.trim()).filter(Boolean).join(', ')}`,
          });
          if (success) App.closeModal();
        });
      });
    });

    document.getElementById('btn-barcode')?.addEventListener('click', () => {
      App.openModal('Barcode Lookup', `
        <div class="space-y-3">
          <p class="text-xs text-muted">Look up packaged food on Open Food Facts. The product barcode is sent to its public API; review serving size and values before logging.</p>
          <label class="block text-xs font-semibold text-muted">Barcode<input id="barcode-value" inputmode="numeric" autocomplete="off" class="field-input mt-1 w-full px-3 py-2 text-sm" placeholder="Scan or enter 8–14 digits" /></label>
          <label class="block text-xs font-semibold text-muted">Serving amount (g)<input id="barcode-grams" type="number" min="0.1" max="5000" step="1" value="100" class="field-input mt-1 w-full px-3 py-2" /></label>
          <div class="flex flex-wrap gap-2"><button id="barcode-search" type="button" class="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white">Look up</button><button id="barcode-scan" type="button" class="rounded-xl border border-line px-4 py-2 text-xs font-semibold">Use camera</button></div>
          <p id="barcode-status" role="status" class="min-h-5 text-xs text-muted"></p>
          <div class="relative hidden aspect-video overflow-hidden rounded-xl bg-black" id="barcode-camera-wrap"><video id="barcode-video" autoplay playsinline muted class="h-full w-full object-cover"></video></div>
        </div>
      `, () => {
        const status = document.getElementById('barcode-status');
        const stopBarcodeCamera = () => {
          if (App.runtime.activeStream) {
            App.runtime.activeStream.getTracks().forEach((track) => track.stop());
            App.runtime.activeStream = null;
          }
          const video = document.getElementById('barcode-video');
          if (video) video.srcObject = null;
        };
        const searchProduct = async () => {
          const barcode = document.getElementById('barcode-value').value.trim();
          const grams = Number(document.getElementById('barcode-grams').value);
          if (!/^\d{8,14}$/.test(barcode)) { status.textContent = 'Enter a valid product barcode (8–14 digits).'; return; }
          if (!Number.isFinite(grams) || grams <= 0 || grams > 5000) { status.textContent = 'Enter a serving amount above 0 and no more than 5,000 g.'; return; }
          const button = document.getElementById('barcode-search');
          button.disabled = true;
          status.textContent = 'Searching Open Food Facts…';
          try {
            const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,nutriments`);
            if (!response.ok) throw new Error(`Product lookup failed (${response.status}).`);
            const result = await response.json();
            if (result.status !== 1 || !result.product) throw new Error('No matching product was found. Check the barcode or enter the values manually.');
            const product = result.product;
            const nutrients = product.nutriments || {};
            const perServing = (key) => roundMacro((Number(nutrients[`${key}_100g`]) || 0) * grams / 100);
            const name = String(product.product_name || '').trim();
            if (!name) throw new Error('Product found, but it has no name. Enter the meal manually.');
            document.getElementById('meal-name').value = `${name} (${grams} g)`;
            document.getElementById('meal-cal').value = perServing('energy-kcal');
            document.getElementById('meal-pro').value = perServing('proteins');
            document.getElementById('meal-carb').value = perServing('carbohydrates');
            document.getElementById('meal-fat').value = perServing('fat');
            document.getElementById('meal-fiber').value = perServing('fiber');
            App.closeModal();
            showToast('Product values filled in. Review and log when ready.', 'ok');
          } catch (error) {
            status.textContent = error?.message || 'Could not look up this product. Check your connection and try again.';
          } finally {
            if (button.isConnected) button.disabled = false;
          }
        };
        document.getElementById('barcode-search')?.addEventListener('click', searchProduct);
        document.getElementById('barcode-value')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') searchProduct(); });
        document.getElementById('barcode-scan')?.addEventListener('click', async () => {
          if (typeof window.BarcodeDetector !== 'function') {
            status.textContent = 'Live barcode scanning is not supported in this browser. Enter the barcode manually.';
            document.getElementById('barcode-value')?.focus();
            return;
          }
          if (!navigator.mediaDevices?.getUserMedia) {
            status.textContent = 'Camera access is unavailable. Enter the barcode manually.';
            return;
          }
          try {
            const supportedFormats = await window.BarcodeDetector.getSupportedFormats();
            const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'].filter((format) => supportedFormats.includes(format));
            if (!formats.length) throw new Error('This camera does not support product barcode formats. Enter the barcode manually.');
            const detector = new window.BarcodeDetector({ formats });
            App.runtime.activeStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
            const video = document.getElementById('barcode-video');
            document.getElementById('barcode-camera-wrap').classList.remove('hidden');
            video.srcObject = App.runtime.activeStream;
            await video.play();
            status.textContent = 'Hold the barcode inside the camera frame.';
            const detect = async () => {
              if (!video.isConnected || !App.runtime.activeStream) return;
              try {
                const results = await detector.detect(video);
                if (results.length) {
                  document.getElementById('barcode-value').value = results[0].rawValue;
                  stopBarcodeCamera();
                  await searchProduct();
                  return;
                }
              } catch (error) {
                status.textContent = error?.message || 'Camera scan failed. Enter the barcode manually.';
                stopBarcodeCamera();
                return;
              }
              window.requestAnimationFrame(detect);
            };
            window.requestAnimationFrame(detect);
          } catch (error) {
            status.textContent = error?.message || 'Could not start the camera. Enter the barcode manually.';
          }
        });
      });
    });

    document.getElementById('btn-clear-meal')?.addEventListener('click', () => {
      ['meal-name', 'meal-note', 'meal-cal', 'meal-pro', 'meal-carb', 'meal-fat', 'meal-fiber'].forEach((id) => {
        document.getElementById(id).value = '';
      });
      clearMealPhoto();
      document.getElementById('meal-cat').selectedIndex = 0;
    });

    document.getElementById('btn-save-fav')?.addEventListener('click', () => {
      const name = document.getElementById('meal-name')?.value.trim();
      if (!name) return showToast('Enter a meal name first', 'err');
      const fav = {
        id: App.uid('fav'),
        category: document.getElementById('meal-cat')?.value || 'Meal',
        name,
        calories: Math.max(0, Math.round(App.toNum(document.getElementById('meal-cal')?.value, 0))),
        protein: Math.max(0, Math.round(App.toNum(document.getElementById('meal-pro')?.value, 0))),
        carbs: Math.max(0, Math.round(App.toNum(document.getElementById('meal-carb')?.value, 0))),
        fat: Math.max(0, Math.round(App.toNum(document.getElementById('meal-fat')?.value, 0))),
        fiber: Math.max(0, Math.round(App.toNum(document.getElementById('meal-fiber')?.value, 0))),
      };
      state.favorites.push(fav);
      App.saveLocal();
      if (typeof App.persistDoc === 'function') App.persistDoc('favorites', fav.id, fav);
      showToast('Saved to 1-Tap Favorites', 'ok');
      App.renderView();
    });

    main.querySelectorAll('[data-fav-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fav = state.favorites.find((f) => f.id === btn.dataset.favAdd);
        if (!fav) return;
        day.meals.unshift({ ...fav, id: App.uid('meal'), time: localTime() });
        persistDay(dk, day);
        showToast(`Logged ${fav.name}`, 'ok');
        App.renderView();
      });
    });

    main.querySelectorAll('[data-fav-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.favDel;
        state.favorites = state.favorites.filter((f) => f.id !== id);
        App.saveLocal();
        if (typeof App.removeDoc === 'function') App.removeDoc('favorites', id);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-meal-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        day.meals = day.meals.filter((m) => m.id !== btn.dataset.mealDel);
        persistDay(dk, day);
        App.renderView();
      });
    });

    main.querySelectorAll('[data-meal-duplicate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const meal = day.meals.find((item) => item.id === btn.dataset.mealDuplicate);
        if (!meal) return;
        day.meals.unshift({ ...meal, id: App.uid('meal'), time: localTime() });
        persistDay(dk, day);
        showToast(`Duplicated ${meal.name}`, 'ok');
        App.renderView();
      });
    });
  };

  App.renderNutrition = renderNutrition;
}

export { registerNutrition as registerNutritionView };
export default registerNutrition;
