// FitWith_RD — Production Path A Configuration
// NEVER place GEMINI_API_KEY here; store it only in Vercel Environment Variables.
window.__FITWITH_CONFIG__ = {
  appId: 'fitwith-rd-prod',
  aiProxyUrl: '/api/ai',
  creator: { name: 'Rupan Dutta', instagram: '@aghori_banda', youtube: '@vibewithrd', email: 'duttard27@gmail.com' },
  firebaseConfig: {
    apiKey: 'AIzaSyBh4pB3Our96STUwpCCXKbz8HzzxZPuiHI',
    authDomain: 'fitwith-rd.firebaseapp.com',
    projectId: 'fitwith-rd',
    storageBucket: 'fitwith-rd.firebasestorage.app',
    messagingSenderId: '227611505006',
    appId: "1:227611505006:web:c31aed8e2f488f2224917f",
    measurementId: "G-4JTN58D7C9"
  },
};
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
