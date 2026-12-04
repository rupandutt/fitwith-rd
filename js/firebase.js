import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
    import { getAuth, signInAnonymously, signInWithCustomToken, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
    import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager, doc, setDoc, deleteDoc, collection, getDocs, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

export default function registerFirebase(App) {
      const pendingDocWrites = new Set();
      const docKey = (userId, col, id) => `${userId || 'local'}:${col}/${id}`;

      const hasRealFirebase = () => {
        const cfg = App.DEPLOY_CFG?.firebaseConfig;
        return Boolean(cfg?.apiKey && cfg.apiKey !== 'PASTE_YOUR_FIREBASE_API_KEY');
      };

      const updateSyncUI = (label, colorClass = 'text-mint', dotClass = 'bg-mint') => {
        const badge = document.getElementById('sync-badge-side');
        if (badge) badge.innerHTML = `<span class="w-2 h-2 rounded-full ${dotClass}"></span><span class="${colorClass}">${App.esc(label)}</span>`;
        const slot = document.getElementById('auth-sidebar-slot');
        if (!slot) return;
        const { auth, currentUser } = App.runtime;
        if (auth && currentUser && !currentUser.isAnonymous) {
          slot.innerHTML = `<div class="flex items-center justify-between gap-2 text-[11px]"><span class="truncate text-muted" title="${App.esc(currentUser.email || '')}">${App.esc(currentUser.email || 'Signed In')}</span><button id="btn-sign-out" class="text-brand font-semibold hover:underline shrink-0">Sign Out</button></div>`;
          document.getElementById('btn-sign-out')?.addEventListener('click', () => App.signOutUser());
        } else if (auth && hasRealFirebase()) {
          slot.innerHTML = `<button id="btn-open-auth" class="w-full py-2 rounded-xl bg-subtle border border-line text-xs font-semibold text-ink hover:border-brand transition">Sign In / Cloud Sync</button>`;
          document.getElementById('btn-open-auth')?.addEventListener('click', () => App.openAuthModal());
        } else {
          slot.innerHTML = `<div class="text-[11px] text-faint">Local-first cache active</div>`;
        }
      };

      const signInGoogle = async () => {
        if (!App.runtime.auth || !hasRealFirebase()) return App.showToast('Add Firebase config in js/config.js first', 'info');
        try {
          await signInWithPopup(App.runtime.auth, new GoogleAuthProvider());
          App.closeModal();
          App.showToast('Signed in with Google — Cloud Sync active', 'ok');
        } catch (e) { App.showToast(e?.message?.replace('Firebase: ', '') || 'Google Sign-In failed', 'err'); }
      };

      const signOutUser = async () => {
        if (!App.runtime.auth) return;
        try {
          await signOut(App.runtime.auth);
          if (App.runtime.currentUser) {
            App.runtime.unsubs.forEach((unsubscribe) => { try { unsubscribe(); } catch {} });
            App.runtime.unsubs = [];
            App.runtime.currentUser = null;
            App.loadLocal('guest');
            App.applyTheme();
            App.syncDateInput();
          }
          App.updateSyncUI('Local Ready');
          App.showToast('Signed out', 'info');
          App.renderView();
        } catch (error) {
          console.error('Could not sign out', error);
          App.showToast(error?.message?.replace('Firebase: ', '') || 'Could not sign out. Please try again.', 'err');
        }
      };

      const openAuthModal = () => {
        if (!App.runtime.auth || !hasRealFirebase()) {
          return App.showToast('Configure Firebase in js/config.js to enable multi-device sign-in', 'info');
        }
        App.openModal('Sign In to FitWith_RD', `
          <div class="space-y-4">
            <button id="btn-auth-google" type="button" class="w-full py-2.5 rounded-xl bg-ink text-card text-xs font-semibold hover:opacity-90 transition">Continue with Google</button>
            <div class="relative text-center text-[11px] text-faint"><span class="bg-card px-2 relative z-10">or with Email & Password</span><div class="border-t border-line absolute inset-x-0 top-1/2"></div></div>
            <div class="space-y-2.5">
              <input id="auth-email" type="email" placeholder="you@example.com" class="field-input w-full px-3.5 py-2.5 text-sm" />
              <input id="auth-pass" type="password" placeholder="Password (min 6 characters)" class="field-input w-full px-3.5 py-2.5 text-sm" />
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs">
              <button id="btn-auth-login" type="button" class="py-2.5 rounded-xl bg-brand text-white font-semibold hover:opacity-90 transition">Sign In</button>
              <button id="btn-auth-signup" type="button" class="py-2.5 rounded-xl bg-subtle border border-line text-ink font-semibold hover:border-brand transition">Create Account</button>
            </div>
            <p id="auth-err" class="text-xs text-brand text-center hidden"></p>
          </div>
        `, () => {
          const errEl = document.getElementById('auth-err');
          const showErr = (m) => { errEl.textContent = m; errEl.classList.remove('hidden'); };
          document.getElementById('btn-auth-google')?.addEventListener('click', signInGoogle);
          document.getElementById('btn-auth-login')?.addEventListener('click', async () => {
            const em = document.getElementById('auth-email').value.trim(), pw = document.getElementById('auth-pass').value;
            if (!em || pw.length < 6) return showErr('Enter a valid email and 6+ char password.');
            try { await signInWithEmailAndPassword(App.runtime.auth, em, pw); App.closeModal(); App.showToast('Signed in!', 'ok'); }
            catch (e) { showErr(e?.message?.replace('Firebase: ', '') || 'Sign in failed'); }
          });
          document.getElementById('btn-auth-signup')?.addEventListener('click', async () => {
            const em = document.getElementById('auth-email').value.trim(), pw = document.getElementById('auth-pass').value;
            if (!em || pw.length < 6) return showErr('Enter a valid email and 6+ char password.');
            try { await createUserWithEmailAndPassword(App.runtime.auth, em, pw); App.closeModal(); App.showToast('Account created & synced!', 'ok'); }
            catch (e) { showErr(e?.message?.replace('Firebase: ', '') || 'Sign up failed'); }
          });
        });
      };

      const persistDoc = async (col, id, data) => {
        const { db, currentUser } = App.runtime;
        const key = docKey(currentUser?.uid, col, id);
        const updatedAt = Math.max(Date.now(), (Number(data?._updatedAt) || 0) + 1);
        const payload = { ...data, _updatedAt: updatedAt };
        if (data && typeof data === 'object') data._updatedAt = updatedAt;
        pendingDocWrites.add(key);
        App.saveLocal();
        if (!db || !currentUser) {
          pendingDocWrites.delete(key);
          return true;
        }
        try {
          await setDoc(doc(db, 'artifacts', App.APP_ID, 'users', currentUser.uid, col, id), payload);
          return true;
        } catch (error) {
          console.error(`Could not sync ${col}/${id}`, error);
          App.showToast(`Cloud sync failed; local changes are saved. ${error?.message || ''}`.trim(), 'err');
          return false;
        } finally {
          pendingDocWrites.delete(key);
        }
      };

      const mergeSnapshotCollection = (col, snap, userId) => {
        let changed = false;
        snap.forEach((snapshotDoc) => {
          const id = snapshotDoc.id;
          const key = docKey(userId, col, id);
          if (pendingDocWrites.has(key)) return;
          const remote = snapshotDoc.data();
          const local = App.state[col]?.[id];
          if (local && (Number(local._updatedAt) || 0) > (Number(remote._updatedAt) || 0)) {
            persistDoc(col, id, local);
            return;
          }
          App.state[col][id] = remote;
          changed = true;
        });
        if (changed) {
          App.saveLocal();
          App.renderView();
        }
      };

      const removeDoc = async (col, id) => {
        App.saveLocal();
        const { db, currentUser } = App.runtime;
        if (!db || !currentUser) return;
        try { await deleteDoc(doc(db, 'artifacts', App.APP_ID, 'users', currentUser.uid, col, id)); } catch {}
      };

      const deleteAllUserData = async () => {
        const { db, currentUser } = App.runtime;
        if (db && currentUser) {
          const base = ['artifacts', App.APP_ID, 'users', currentUser.uid];
          for (const col of ['dailyLogs', 'weights', 'templates', 'favorites']) {
            try {
              const snap = await getDocs(collection(db, ...base, col));
              await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
            } catch {}
          }
          try { await deleteDoc(doc(db, ...base, 'settings', 'main')); } catch {}
        }
        App.clearLocal();
        localStorage.removeItem(App.STORAGE_KEY);
        App.resetUserData();
        App.applyTheme();
      };

      const initCloudSync = () => {
        let fbConfig = null;
        try {
          if (hasRealFirebase()) fbConfig = App.DEPLOY_CFG.firebaseConfig;
          else if (typeof __firebase_config !== 'undefined') fbConfig = JSON.parse(__firebase_config);
        } catch {}
        if (!fbConfig) {
          App.loadLocal('guest', { migrateLegacy: true });
          App.applyTheme();
          updateSyncUI('Local Ready');
          return;
        }
        try {
          const fbApp = initializeApp(fbConfig);
          App.runtime.auth = getAuth(fbApp);
          try {
            App.runtime.db = initializeFirestore(fbApp, {
              ignoreUndefinedProperties: true,
              localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
            });
          } catch { App.runtime.db = getFirestore(fbApp); }
          updateSyncUI('Connecting...', 'text-amberc', 'bg-amberc');

          let authStateResolved = false;
          onAuthStateChanged(App.runtime.auth, (user) => {
            const previousUid = App.runtime.currentUser?.uid || null;
            const nextUid = user?.uid || null;
            const identityChanged = !authStateResolved || previousUid !== nextUid;
            App.runtime.unsubs.forEach((u) => { try { u(); } catch {} });
            App.runtime.unsubs = [];
            App.runtime.currentUser = user;
            if (identityChanged) {
              App.loadLocal(user ? `user:${user.uid}` : 'guest');
              App.applyTheme();
              App.syncDateInput();
            }
            authStateResolved = true;
            if (!user) { updateSyncUI('Local Ready'); App.renderView(); return; }
            updateSyncUI(user.isAnonymous ? 'Cloud Synced' : 'Account Synced');
            const db = App.runtime.db;
            const base = ['artifacts', App.APP_ID, 'users', user.uid];
            const isCurrentUser = () => App.runtime.currentUser?.uid === user.uid;
            App.runtime.unsubs.push(
              onSnapshot(doc(db, ...base, 'settings', 'main'), (snap) => {
                if (!isCurrentUser()) return;
                if (snap.exists()) {
                  App.state.settings = App.normalizeSettings(snap.data());
                  App.applyTheme(); App.saveLocal(); App.renderView();
                }
              }),
              onSnapshot(collection(db, ...base, 'dailyLogs'), (snap) => {
                if (!isCurrentUser()) return;
                mergeSnapshotCollection('dailyLogs', snap, user.uid);
              }),
              onSnapshot(collection(db, ...base, 'weights'), (snap) => {
                if (!isCurrentUser()) return;
                const next = {}; snap.forEach((d) => { next[d.id] = d.data(); });
                if (Object.keys(next).length) { App.state.weights = next; App.saveLocal(); App.renderView(); }
              }),
              onSnapshot(collection(db, ...base, 'templates'), (snap) => {
                if (!isCurrentUser()) return;
                const arr = []; snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
                if (arr.length) { App.state.templates = arr; App.saveLocal(); App.renderView(); }
              }),
              onSnapshot(collection(db, ...base, 'favorites'), (snap) => {
                if (!isCurrentUser()) return;
                const arr = []; snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
                if (arr.length) { App.state.favorites = arr; App.saveLocal(); App.renderView(); }
              }),
            );
          });

          if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
            signInWithCustomToken(App.runtime.auth, __initial_auth_token).catch(() => signInAnonymously(App.runtime.auth).catch(() => {}));
          } else if (!hasRealFirebase()) {
            signInAnonymously(App.runtime.auth).catch(() => {});
          }
        } catch (error) {
          console.error('Could not initialize cloud sync', error);
          App.loadLocal('guest');
          App.applyTheme();
          updateSyncUI('Local Ready');
        }
      };

      Object.assign(App, { hasRealFirebase, updateSyncUI, signInGoogle, signOutUser, openAuthModal, persistDoc, removeDoc, deleteAllUserData, initCloudSync });
    }
