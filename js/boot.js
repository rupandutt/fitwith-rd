export default function registerBoot(App) {
      const NAV_ITEMS = [
        { id: 'overview', label: 'Overview', sub: 'Daily compliance, vitals & 7-day insights', icon: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>' },
        { id: 'nutrition', label: 'Nutrition', sub: 'Meals, AI macros & photos', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 3v7a3 3 0 003 3v8M7 3v7M10 3v7M17 3v18m0-18a3 3 0 013 3v4a3 3 0 01-3 3"/>' },
        { id: 'gym', label: 'Workouts', sub: 'Exercise log, one-tap timers & training insights', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/>' },
        { id: 'biometrics', label: 'Weight', sub: 'EWMA trend, expenditure & body metrics', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 17l6-6 4 4 8-8M17 7h4v4"/>' },
        { id: 'settings', label: 'Settings', sub: 'Targets, auto-macros, account & exports', icon: '<circle cx="12" cy="12" r="3"/><path stroke-linecap="round" stroke-linejoin="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>' },
      ];

      App.renderNav = () => {
        const requiresPlanSetup = !App.state.settings.profileCompleted || !App.isCalorieProfileComplete(App.state.settings);
        if (requiresPlanSetup) {
          document.getElementById('desktop-nav').innerHTML = '';
          document.getElementById('mobile-nav').innerHTML = '';
          document.getElementById('page-title').textContent = 'Personal Plan Setup';
          document.getElementById('page-subtitle').textContent = 'Complete your calorie and macro plan to continue';
          return;
        }
        document.getElementById('desktop-nav').innerHTML = NAV_ITEMS.map((n) => `<button data-nav="${n.id}" class="nav-pill w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted hover:text-ink hover:bg-subtle transition ${App.state.view === n.id ? 'active' : ''}"><svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">${n.icon}</svg><span>${n.label}</span></button>`).join('');
        document.getElementById('mobile-nav').innerHTML = NAV_ITEMS.map((n) => `<button data-nav="${n.id}" class="mobile-tab flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium text-muted ${App.state.view === n.id ? 'active' : ''}"><svg class="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">${n.icon}</svg><span>${n.label}</span></button>`).join('');
        document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => { App.state.view = b.dataset.nav; App.renderView(); }));
        const cur = NAV_ITEMS.find((n) => n.id === App.state.view) || NAV_ITEMS[0];
        document.getElementById('page-title').textContent = cur.label;
        document.getElementById('page-subtitle').textContent = cur.sub;
      };

      let hasDeferredViewRender = false;
      const focusedFormFieldInMain = () => {
        const main = document.getElementById('app-main');
        const active = document.activeElement;
        return Boolean(main && main.contains(active) && active.matches('input:not([type="file"]), textarea, select'));
      };
      const flushDeferredViewRender = () => {
        if (!hasDeferredViewRender) return;
        const active = document.activeElement;
        const main = document.getElementById('app-main');
        if (main?.contains(active) || active?.matches('a, button, input, textarea, select, [tabindex]:not([tabindex="-1"])')) return;
        hasDeferredViewRender = false;
        App.renderView();
      };
      document.addEventListener('focusout', () => window.setTimeout(flushDeferredViewRender, 0));

      const formatTimer = (seconds) => {
        const total = Math.max(0, Math.floor(Number(seconds) || 0));
        const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), remainder = total % 60;
        return hours
          ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
          : `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
      };
      const updateWorkoutTimerDock = () => {
        const dock = document.getElementById('workout-timer-dock');
        if (!dock) return;
        const timer = App.getWorkoutTimerSummary();
        if (!timer) {
          dock.classList.add('hidden');
          dock.dataset.timerKey = '';
          return;
        }
        dock.classList.remove('hidden');
        const timerKey = `${timer.dateKey}:${timer.exercise.id}:${timer.running}:${timer.exercise.timerComplete === true}`;
        if (dock.dataset.timerKey !== timerKey) {
          dock.dataset.timerKey = timerKey;
          const toggleLabel = timer.running ? 'Pause' : timer.exercise.timerComplete ? 'Start again' : 'Resume';
          dock.innerHTML = `<div class="timer-dock-content"><div class="min-w-0"><div class="text-[10px] font-semibold uppercase tracking-wide text-muted">${timer.running ? 'Exercise timer running' : timer.exercise.timerComplete ? 'Exercise timer finished' : 'Exercise timer paused'} · ${App.esc(timer.dateKey)}</div><div class="flex items-baseline gap-2"><span class="truncate text-sm font-bold text-ink">${App.esc(timer.exercise.name)}</span><span data-dock-timer class="font-mono text-lg font-bold text-skyc">${formatTimer(timer.elapsedSeconds)}</span></div></div><div class="flex shrink-0 gap-1.5"><button type="button" data-dock-action="toggle" class="rounded-lg bg-skyc px-3 py-2 text-xs font-bold text-white">${toggleLabel}</button>${timer.exercise.timerComplete ? '' : '<button type="button" data-dock-action="finish" class="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink">Finish</button>'}</div></div>`;
        } else {
          const timerText = dock.querySelector('[data-dock-timer]');
          if (timerText) timerText.textContent = formatTimer(timer.elapsedSeconds);
        }
        const currentLog = App.state.dailyLogs[App.state.selectedDate];
        (currentLog?.gym?.exercises || []).forEach((exercise) => {
          const display = document.querySelector(`[data-exercise-timer-display="${CSS.escape(exercise.id)}"]`);
          if (display) display.textContent = formatTimer(App.getExerciseTimerSeconds(exercise));
        });
      };
      App.updateWorkoutTimerDock = updateWorkoutTimerDock;
      document.getElementById('workout-timer-dock')?.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-dock-action]');
        if (!button) return;
        const timer = App.getWorkoutTimerSummary();
        if (!timer) return updateWorkoutTimerDock();
        button.disabled = true;
        try {
          if (button.dataset.dockAction === 'finish') {
            await App.pauseExerciseTimer(timer.dateKey, timer.exercise.id, true);
            App.showToast(`Finished ${timer.exercise.name} timer`, 'ok');
          } else if (timer.running) {
            await App.pauseExerciseTimer(timer.dateKey, timer.exercise.id);
          } else {
            await App.startExerciseTimer(timer.dateKey, timer.exercise.id);
          }
          App.renderView();
          updateWorkoutTimerDock();
        } catch (error) {
          App.showToast(error?.message || 'Could not update the exercise timer. Please try again.', 'err');
          button.disabled = false;
        }
      });
      window.setInterval(updateWorkoutTimerDock, 1000);
      document.addEventListener('visibilitychange', updateWorkoutTimerDock);
      window.addEventListener('focus', updateWorkoutTimerDock);

      App.renderView = () => {
        if (App.state.view === 'workouts') App.state.view = 'gym';
        const main = document.getElementById('app-main');
        if (focusedFormFieldInMain()) {
          hasDeferredViewRender = true;
          return;
        }
        hasDeferredViewRender = false;
        App.destroyCharts(); App.renderNav();
        if (!App.state.settings.profileCompleted || !App.isCalorieProfileComplete(App.state.settings)) {
          App.state.view = 'settings';
          App.renderPlanOnboarding(main);
          return;
        }
        const routes = {
          overview: App.renderOverview,
          nutrition: App.renderNutrition,
          gym: App.renderGym,
          biometrics: App.renderBiometrics,
          settings: App.renderSettings,
        };
        const render = routes[App.state.view];
        if (typeof render === 'function') render(main);
        else {
          App.state.view = 'overview';
          App.renderOverview(main);
        }
      };

      window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); App.runtime.deferredInstallPrompt = e; });
      document.getElementById('btn-footer-privacy')?.addEventListener('click', () => App.openModal('Privacy Policy — FitWith_RD', `
        <div class="space-y-3 text-xs text-muted leading-relaxed">
          <p><strong class="text-ink">Your fitness data stays strictly yours.</strong> FitWith_RD uses local-first caching with zero ad trackers.</p>
          <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Local Storage:</strong> Meals, workouts, weigh-ins, and vitals are cached separately for each signed-in account and separately for local guest use, supporting offline access.</li>
            <li><strong>Private Cloud Sync:</strong> When signed in, records are isolated per user ID via Firestore Security Rules. Signing out hides that account's data from the active app; it does not delete cloud records.</li>
            <li><strong>AI Processing:</strong> Meal text, food photos, and exercise names are sent only when you press an AI button.</li>
          </ul>
          <p class="pt-2 border-t border-line">Contact: <a href="mailto:duttard27@gmail.com" class="text-skyc hover:underline">duttard27@gmail.com</a></p>
        </div>`));

      document.getElementById('btn-footer-disclaimer')?.addEventListener('click', () => App.openModal('Health & Fitness Disclaimer', `
        <div class="space-y-3 text-xs text-muted leading-relaxed">
          <p><strong class="text-ink">Informational Tracking Tool Only:</strong> Auto-calculated macros, adaptive calorie suggestions, AI food vision macros, and ACSM MET workout burn values are physiological estimates.</p>
          <p>FitWith_RD does not provide medical advice or diagnosis. Consult a physician or registered dietitian before making major diet or training changes.</p>
          <p class="pt-2 border-t border-line">
            Built by <strong class="text-ink">Rupan Dutta</strong>
            (<a href="https://instagram.com/aghori_banda" target="_blank" rel="noopener noreferrer" class="text-brand hover:underline">Instagram</a>
            · <a href="https://www.youtube.com/@vibewithrd" target="_blank" rel="noopener noreferrer" class="text-[#FF0000] hover:underline">YouTube</a>)
          </p>
        </div>`));

      document.getElementById('btn-footer-install')?.addEventListener('click', () => App.openModal('Install FitWith_RD (PWA)', `
        <div class="space-y-4 text-xs text-muted leading-relaxed">
          <p>Install <strong class="text-ink">FitWith_RD</strong> on your phone or desktop home screen for a full-screen native app experience — completely free.</p>
          ${App.runtime.deferredInstallPrompt ? '<button id="btn-pwa-go" class="w-full py-2.5 rounded-xl bg-brand text-white font-semibold">Install App Now</button>' : ''}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="bg-subtle border border-line rounded-xl p-3 space-y-1"><div class="font-semibold text-ink">iPhone (Safari)</div><p>Open live URL → tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</p></div>
            <div class="bg-subtle border border-line rounded-xl p-3 space-y-1"><div class="font-semibold text-ink">Android (Chrome)</div><p>Open live URL → tap <strong>⋮ Menu</strong> → <strong>Install app</strong>.</p></div>
          </div>
        </div>`, () => {
        document.getElementById('btn-pwa-go')?.addEventListener('click', async () => {
          if (!App.runtime.deferredInstallPrompt) return;
          App.runtime.deferredInstallPrompt.prompt(); await App.runtime.deferredInstallPrompt.userChoice;
          App.runtime.deferredInstallPrompt = null; App.closeModal();
        });
      }));

      document.getElementById('global-date')?.addEventListener('change', (e) => { if (e.target.value) { App.state.selectedDate = e.target.value; App.renderView(); } });
      document.getElementById('btn-date-prev')?.addEventListener('click', () => { App.state.selectedDate = App.shiftDateKey(App.state.selectedDate, -1); App.syncDateInput(); App.renderView(); });
      document.getElementById('btn-date-next')?.addEventListener('click', () => { App.state.selectedDate = App.shiftDateKey(App.state.selectedDate, 1); App.syncDateInput(); App.renderView(); });
      document.getElementById('btn-date-today')?.addEventListener('click', () => { App.state.selectedDate = App.formatDateKey(); App.syncDateInput(); App.renderView(); });
      document.getElementById('btn-theme-toggle')?.addEventListener('click', async () => { App.state.settings.theme = App.isDark() ? 'light' : 'dark'; App.applyTheme(); await App.persistDoc('settings', 'main', App.state.settings); App.renderView(); });
      document.getElementById('modal-close')?.addEventListener('click', App.closeModal);
      document.getElementById('modal-root')?.addEventListener('click', (e) => { if (e.target.id === 'modal-root') App.closeModal(); });
      window.addEventListener('keydown', (e) => { if (e.key === 'Escape') App.closeModal(); });
      const fy = document.getElementById('footer-year'); if (fy) fy.textContent = String(new Date().getFullYear());

      App.applyTheme(); App.syncDateInput(); App.initCloudSync(); App.renderView(); updateWorkoutTimerDock();
    }
