// FitWith_RD — Nutrition Logger & Meal Photo AI
export function registerNutrition(App) {
  const isMobileDevice = () =>
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);

  const persistDay = (dk, day) => {
    App.saveLocal();
    if (typeof App.persistDoc === 'function') App.persistDoc('dailyLogs', dk, day);
  };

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
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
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
            <div class="text-xs font-semibold px-3 py-1.5 rounded-full ${remCal >= 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-500'}">
              ${remCal >= 0 ? `${remCal} kcal left` : `${Math.abs(remCal)} kcal over`}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="p-3 rounded-xl bg-sky-500/5 border border-sky-500/15">
              <div class="flex justify-between text-xs font-semibold mb-1.5">
                <span class="text-sky-600 dark:text-sky-400">Protein</span>
                <span>${totals.protein}g / ${targets.protein}g</span>
              </div>
              <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div class="h-full bg-sky-500 rounded-full transition-all" style="width:${pct(totals.protein, targets.protein)}%"></div>
              </div>
            </div>
            <div class="p-3 rounded-xl bg-amber-500/5 border border-amber-500/15">
              <div class="flex justify-between text-xs font-semibold mb-1.5">
                <span class="text-amber-600 dark:text-amber-400">Carbs</span>
                <span>${totals.carbs}g / ${targets.carbs}g</span>
              </div>
              <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div class="h-full bg-amber-500 rounded-full transition-all" style="width:${pct(totals.carbs, targets.carbs)}%"></div>
              </div>
            </div>
            <div class="p-3 rounded-xl bg-rose-500/5 border border-rose-500/15">
              <div class="flex justify-between text-xs font-semibold mb-1.5">
                <span class="text-rose-600 dark:text-rose-400">Fat</span>
                <span>${totals.fat}g / ${targets.fat}g</span>
              </div>
              <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div class="h-full bg-rose-500 rounded-full transition-all" style="width:${pct(totals.fat, targets.fat)}%"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Add Meal Form -->
        <div class="soft-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="font-display font-bold text-sm">Log a Meal</h3>
            <button id="btn-ai-macros" type="button" class="px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500 hover:text-white text-xs font-semibold transition">
              ✨ Auto-Calc [AI]
            </button>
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
            <span class="text-xs text-muted">${esc(dk)}</span>
          </div>
          ${day.meals.length ? `
            <div class="divide-y divide-slate-200 dark:divide-slate-800">
              ${day.meals.map((m) => `
                <div class="py-3 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-brand/10 text-brand">${esc(m.category)}</span>
                      <span class="font-semibold text-sm truncate">${esc(m.name)}</span>
                    </div>
                    <div class="text-xs text-muted mt-1">
                      <strong class="text-slate-700 dark:text-slate-200">${m.calories} kcal</strong> · P ${m.protein}g · C ${m.carbs}g · F ${m.fat}g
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
          const status = document.getElementById('meal-photo-status');
          if (status) status.textContent = `AI estimate: ${res.calories} kcal · P ${res.protein}g · C ${res.carbs}g · F ${res.fat}g. Review portions and ingredients before logging.`;
          showToast('Photo estimate ready. Review the description and macros before logging.', 'ok');
        } else {
          const res = await App.estimateMealMacrosAI(name);
          if (requestId !== mealPhotoRequest) return;
          document.getElementById('meal-cal').value = res.calories;
          document.getElementById('meal-pro').value = res.protein;
          document.getElementById('meal-carb').value = res.carbs;
          document.getElementById('meal-fat').value = res.fat;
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

    document.getElementById('btn-add-meal')?.addEventListener('click', () => {
      const name = document.getElementById('meal-name')?.value.trim();
      if (!name) return showToast('Enter a meal name', 'err');
      const meal = {
        id: App.uid('meal'),
        category: document.getElementById('meal-cat')?.value || 'Meal',
        name,
        note: document.getElementById('meal-note')?.value.trim() || '',
        ...(mealPhoto ? { photo: mealPhoto } : {}),
        calories: Math.max(0, Math.round(App.toNum(document.getElementById('meal-cal')?.value, 0))),
        protein: Math.max(0, Math.round(App.toNum(document.getElementById('meal-pro')?.value, 0))),
        carbs: Math.max(0, Math.round(App.toNum(document.getElementById('meal-carb')?.value, 0))),
        fat: Math.max(0, Math.round(App.toNum(document.getElementById('meal-fat')?.value, 0))),
      };
      day.meals.unshift(meal);
      persistDay(dk, day);
      showToast(`Logged ${meal.name}`, 'ok');
      App.renderView();
    });

    document.getElementById('btn-clear-meal')?.addEventListener('click', () => {
      ['meal-name', 'meal-note', 'meal-cal', 'meal-pro', 'meal-carb', 'meal-fat'].forEach((id) => {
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
        day.meals.unshift({ ...fav, id: App.uid('meal') });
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
        day.meals.unshift({ ...meal, id: App.uid('meal') });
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
