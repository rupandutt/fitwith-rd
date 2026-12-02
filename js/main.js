// FitWith_RD — Modular Path A Entry Point (Zero Build Step)
import registerConstants from './constants.js';
import registerState from './state.js';
import registerFirebase from './firebase.js';
import registerAI from './ai.js';
import registerAnalytics from './analytics.js';
import registerExports from './exports.js';
import registerOverview from './views/overview.js';
import registerNutrition from './views/nutrition.js';
import registerGym from './views/gym.js';
import registerBiometrics from './views/biometrics.js';
import registerSettings from './views/settings.js';
import registerBoot from './boot.js';

const App = {};
registerConstants(App);
registerState(App);
registerFirebase(App);
registerAI(App);
registerAnalytics(App);
registerExports(App);
registerOverview(App);
registerNutrition(App);
registerGym(App);
registerBiometrics(App);
registerSettings(App);
registerBoot(App);
