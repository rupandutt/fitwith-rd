import test from 'node:test';
import assert from 'node:assert/strict';
import registerState from '../js/state.js';
import registerAnalytics from '../js/analytics.js';

const parseDateKey = (key) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const formatDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const makeStateApp = () => {
  const App = {
    DEFAULT_SETTINGS: {
      profileCompleted: true, startWeight: 78.5, targetWeight: 70, dailyCalories: 1500,
      heightCm: 170, age: 30, sex: 'female', activityLevel: 'moderate', calorieGoal: 'weight_loss',
      macroPreset: 'balanced', targetWeightManual: true, dailyCaloriesManual: true,
      lowCalorieRiskAccepted: false, lowCalorieRiskAcceptedCalories: null, lowCalorieRiskAcceptedSex: null,
      manualMacros: { protein: 150, carbs: 180, fat: 50 },
      weighInDay: 0, waterBottleMl: 750, waterGoalBottles: 4, stepsGoal: 9000, sleepGoal: 7.5,
      modules: { water: true, steps: true, sleep: true }, theme: 'dark',
      calorieCyclingEnabled: false, calorieCycleHighDays: Array(7).fill(false),
    },
    ACTIVITY_LEVELS: { moderate: { multiplier: 1.465 } },
    CALORIE_GOALS: {
      weight_loss: { phase: 'CUT', rateKgPerWeek: 0.5, adjustment: -500 },
      maintain: { phase: 'MAINTENANCE', rateKgPerWeek: 0, adjustment: 0 },
    },
    MACRO_PRESETS: { balanced: { proteinPct: 25, carbsPct: 50, fatPct: 25 } },
    state: {},
  };
  App.parseDateKey = parseDateKey;
  App.formatDateKey = (date = new Date()) => formatDateKey(date);
  App.shiftDateKey = (key, delta) => {
    const date = parseDateKey(key);
    date.setDate(date.getDate() + delta);
    return formatDateKey(date);
  };
  App.getDayLog = (dateKey) => {
    App.state.dailyLogs[dateKey] ||= { meals: [], gym: { status: 'unlogged', duration: 0, exercises: [] }, vitals: {} };
    return App.state.dailyLogs[dateKey];
  };
  App.persistDoc = async () => true;
  registerState(App);
  return App;
};

const addAnalytics = (App) => {
  App.DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  App.state.selectedDate = '2024-01-28';
  App.state.settings = { ...App.DEFAULT_SETTINGS };
  App.state.dailyLogs = {};
  App.state.weights = {};
  App.getLatestWeight = () => 78.5;
  App.getCalorieCycleAdjustment ||= () => 0;
  App.calcAutoTargets = (settings = App.state.settings, dateKey = App.state.selectedDate) => ({
    calories: Math.max(1, Math.round(Number(settings.dailyCalories || 1500) + App.getCalorieCycleAdjustment(settings, dateKey))),
    targetWeight: Number(settings.targetWeight || 70),
    phase: App.CALORIE_GOALS[settings.calorieGoal]?.phase || 'CUT',
  });
  App.estimateMaintenanceCalories = () => 1900;
  registerAnalytics(App);
  return App;
};

test('daily calorie cycling redistributes calories without changing the exact weekly average', () => {
  const App = makeStateApp();
  const settings = {
    ...App.state.settings,
    calorieCyclingEnabled: true,
    calorieCycleHighDays: [true, false, true, false, true, false, false],
  };
  const week = Array.from({ length: 7 }, (_, index) => App.calcAutoTargets(settings, App.shiftDateKey('2024-01-07', index)));
  assert.equal(week.reduce((sum, target) => sum + target.calories, 0), 1500 * 7);
  assert.equal(week[0].calories, 1650);
  assert.equal(week[1].calories, 1387);
  assert.equal(week[2].calories, 1650);
  assert.equal(week[3].calories, 1387);
  assert.equal(week[5].calories, 1388);
});

test('manual macro targets scale with cycling calories while the base plan remains unchanged', () => {
  const App = makeStateApp();
  const settings = {
    ...App.state.settings,
    calorieCyclingEnabled: true,
    calorieCycleHighDays: [true, false, false, false, false, false, false],
  };
  const highDay = App.calcAutoTargets(settings, '2024-01-07');
  const lowDay = App.calcAutoTargets(settings, '2024-01-08');
  assert.equal(highDay.calories, 1650);
  assert.equal(lowDay.calories, 1475);
  assert.equal(highDay.protein, Math.round(150 * 1650 / 1500));
  assert.equal(lowDay.protein, Math.round(150 * 1475 / 1500));
});

test('step calorie estimate returns a non-negative, weight-aware approximation', () => {
  const App = addAnalytics(makeStateApp());
  assert.equal(App.estimateStepCalories(5500, 78.5), 216);
  assert.equal(App.estimateStepCalories(0, 78.5), 0);
  assert.equal(App.estimateStepCalories(-100, 78.5), 0);
});

test('EWMA smooths scale weight and adaptive TDEE waits for at least 14 logged days', () => {
  const App = addAnalytics(makeStateApp());
  App.state.weights = {
    '2024-01-01': { weight: 80 },
    '2024-01-14': { weight: 79 },
    '2024-01-28': { weight: 78 },
  };
  const series = App.getWeightTrendSeries();
  assert.equal(series[1].trend, 79.75);
  assert.equal(series[2].trend, 79.31);

  for (let index = 0; index < 14; index++) {
    const day = Math.round(index * 27 / 13);
    const key = App.shiftDateKey('2024-01-01', day);
    App.state.dailyLogs[key] = { meals: [{ calories: 1800 }], gym: { exercises: [] }, vitals: {} };
  }
  assert.equal(App.calculateAdaptiveTDEE('2024-01-28').method, 'adaptive');

  delete App.state.dailyLogs['2024-01-28'];
  assert.equal(App.calculateAdaptiveTDEE('2024-01-28').method, 'mifflin');
  assert.equal(App.calculateAdaptiveTDEE('2024-01-28').calories, 1900);
});

test('starting a new exercise timer pauses the previous one without changing workout duration', async () => {
  const App = makeStateApp();
  const firstDay = App.getDayLog('2024-01-28');
  const secondDay = App.getDayLog('2024-01-29');
  firstDay.gym.exercises.push({ id: 'squat', name: 'Squat', duration: 12, sets: [] });
  secondDay.gym.exercises.push({ id: 'row', name: 'Row', duration: 9, sets: [] });
  await App.startExerciseTimer('2024-01-28', 'squat');
  await App.startExerciseTimer('2024-01-29', 'row');
  assert.equal(firstDay.gym.exercises[0].timerStartedAt, null);
  assert.equal(secondDay.gym.exercises[0].timerStartedAt > 0, true);
  assert.equal(firstDay.gym.exercises[0].duration, 12);
  assert.equal(secondDay.gym.exercises[0].duration, 9);
  await App.pauseExerciseTimer('2024-01-29', 'row', true);
  assert.equal(secondDay.gym.exercises[0].timerComplete, true);
  assert.equal(secondDay.gym.exercises[0].timerStartedAt, null);
});

test('weekly check-in cannot bypass the low-calorie floor or create an unsafe cycling day', async () => {
  const App = addAnalytics(makeStateApp());
  App.state.settings.dailyCalories = 1250;
  await assert.rejects(() => App.applyWeeklyCheckinAdjustment(-100), /low-calorie plan/i);

  App.state.settings.dailyCalories = 1210;
  App.state.settings.calorieCyclingEnabled = true;
  App.state.settings.calorieCycleHighDays = [true, false, false, false, false, false, false];
  await assert.rejects(() => App.applyWeeklyCheckinAdjustment(0), /cycled day/i);
});

