export default function registerConstants(App) {
      const STORAGE_KEY = 'fitwith_rd_state_v4';
      const DEPLOY_CFG = window.__FITWITH_CONFIG__ || null;
      const APP_ID = DEPLOY_CFG?.appId || (typeof __app_id !== 'undefined' ? __app_id : 'fitwith-rd-default');
      const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Core', 'Cardio', 'Full Body'];
      const EXERCISE_CATEGORIES = ['Compound Push', 'Compound Pull', 'Lower Body', 'Isolation', 'Core / Stability', 'Cardio / Conditioning'];
      const MEAL_CATS = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Pre/Post Workout'];
      const ACTIVITY_LEVELS = {
        bmr: { label: 'Basal Metabolic Rate (BMR)', multiplier: 1.0 },
        sedentary: { label: 'Sedentary: little or no exercise', multiplier: 1.2 },
        light: { label: 'Light: exercise 1-3 times/week', multiplier: 1.375 },
        moderate: { label: 'Moderate: exercise 4-5 times/week', multiplier: 1.465 },
        active: { label: 'Active: daily exercise or intense exercise 3-4 times/week', multiplier: 1.55 },
        very_active: { label: 'Very Active: intense exercise 6-7 times/week', multiplier: 1.725 },
        extra_active: { label: 'Extra Active: very intense exercise daily, or physical job', multiplier: 1.9 },
      };
      const CALORIE_GOALS = {
        maintain: { label: 'Maintain weight', rateKgPerWeek: 0, adjustment: 0, phase: 'MAINTENANCE' },
        mild_loss: { label: 'Mild weight loss', rateKgPerWeek: 0.25, adjustment: -250, phase: 'CUT' },
        weight_loss: { label: 'Weight loss', rateKgPerWeek: 0.5, adjustment: -500, phase: 'CUT' },
        extreme_loss: { label: 'Extreme weight loss', rateKgPerWeek: 1, adjustment: -1000, phase: 'CUT' },
        mild_gain: { label: 'Mild weight gain', rateKgPerWeek: 0.25, adjustment: 250, phase: 'BULK' },
        weight_gain: { label: 'Weight gain', rateKgPerWeek: 0.5, adjustment: 500, phase: 'BULK' },
        fast_gain: { label: 'Fast weight gain', rateKgPerWeek: 1, adjustment: 1000, phase: 'BULK' },
      };
      const MACRO_PRESETS = {
        balanced: { label: 'Balanced', proteinPct: 25, carbsPct: 50, fatPct: 25 },
        high_protein: { label: 'High Protein', proteinPct: 35, carbsPct: 40, fatPct: 25 },
        low_carb: { label: 'Low Carb', proteinPct: 35, carbsPct: 25, fatPct: 40 },
        low_fat: { label: 'Low Fat', proteinPct: 30, carbsPct: 55, fatPct: 15 },
      };
      const MUSCLE_COLORS = {
        Chest: '#F43F5E', Back: '#0EA5E9', Shoulders: '#F59E0B', Biceps: '#8B5CF6',
        Triceps: '#EC4899', Legs: '#10B981', Core: '#14B8A6', Cardio: '#EF4444', 'Full Body': '#6366F1',
      };
      const DEFAULT_SETTINGS = {
        profileCompleted: false,
        startWeight: 82.0, targetWeight: 74.0, dailyCalories: 2100,
        heightCm: null, age: null, sex: null, activityLevel: 'moderate',
        calorieGoal: null, macroPreset: 'balanced', targetWeightManual: false, dailyCaloriesManual: false,
        lowCalorieRiskAccepted: false, lowCalorieRiskAcceptedCalories: null, lowCalorieRiskAcceptedSex: null,
        manualMacros: { protein: null, carbs: null, fat: null },
        weighInDay: 0, waterBottleMl: 750, waterGoalBottles: 4, stepsGoal: 9000, sleepGoal: 7.5,
        modules: { water: true, steps: true, sleep: true }, theme: 'dark',
        calorieCyclingEnabled: false, calorieCycleHighDays: [false, false, false, false, false, false, false],
      };
      const DEFAULT_TEMPLATES = [
        { id: 'tpl-push', name: 'Push Day', exercises: [
          { name: 'Barbell Bench Press', sets: 4, reps: 8, weight: 60, duration: 12, muscleGroup: 'Chest', category: 'Compound Push' },
          { name: 'Incline Dumbbell Press', sets: 3, reps: 10, weight: 22.5, duration: 10, muscleGroup: 'Chest', category: 'Compound Push' },
          { name: 'Overhead Shoulder Press', sets: 3, reps: 10, weight: 35, duration: 10, muscleGroup: 'Shoulders', category: 'Compound Push' },
          { name: 'Lateral Raises', sets: 4, reps: 15, weight: 10, duration: 8, muscleGroup: 'Shoulders', category: 'Isolation' },
          { name: 'Tricep Rope Pushdown', sets: 3, reps: 12, weight: 25, duration: 8, muscleGroup: 'Triceps', category: 'Isolation' },
        ]},
        { id: 'tpl-pull', name: 'Pull Day', exercises: [
          { name: 'Deadlift', sets: 3, reps: 5, weight: 100, duration: 14, muscleGroup: 'Back', category: 'Compound Pull' },
          { name: 'Lat Pulldown', sets: 4, reps: 10, weight: 55, duration: 10, muscleGroup: 'Back', category: 'Compound Pull' },
          { name: 'Seated Cable Row', sets: 3, reps: 12, weight: 50, duration: 9, muscleGroup: 'Back', category: 'Compound Pull' },
          { name: 'Face Pulls', sets: 3, reps: 15, weight: 20, duration: 7, muscleGroup: 'Shoulders', category: 'Isolation' },
          { name: 'Dumbbell Bicep Curls', sets: 3, reps: 12, weight: 12.5, duration: 8, muscleGroup: 'Biceps', category: 'Isolation' },
        ]},
        { id: 'tpl-legs', name: 'Leg Day', exercises: [
          { name: 'Barbell Back Squat', sets: 4, reps: 8, weight: 80, duration: 14, muscleGroup: 'Legs', category: 'Lower Body' },
          { name: 'Romanian Deadlift', sets: 3, reps: 10, weight: 70, duration: 11, muscleGroup: 'Legs', category: 'Lower Body' },
          { name: 'Leg Press', sets: 3, reps: 12, weight: 140, duration: 10, muscleGroup: 'Legs', category: 'Lower Body' },
          { name: 'Lying Leg Curl', sets: 3, reps: 12, weight: 40, duration: 8, muscleGroup: 'Legs', category: 'Isolation' },
          { name: 'Standing Calf Raises', sets: 4, reps: 15, weight: 50, duration: 7, muscleGroup: 'Legs', category: 'Isolation' },
        ]},
      ];
      const DEFAULT_FAVORITES = [
        { id: 'fav-1', name: 'Whey Isolate + 1 Banana', category: 'Pre/Post Workout', calories: 225, protein: 26, carbs: 28, fat: 2, fiber: 3 },
        { id: 'fav-2', name: '3 Whole Eggs + 2 Sourdough Toast', category: 'Breakfast', calories: 430, protein: 24, carbs: 36, fat: 20, fiber: 4 },
        { id: 'fav-3', name: '200g Grilled Chicken + 150g Rice + Greens', category: 'Lunch', calories: 560, protein: 52, carbs: 54, fat: 11, fiber: 5 },
      ];
      Object.assign(App, {
        STORAGE_KEY, DEPLOY_CFG, APP_ID, DAYS_OF_WEEK, MUSCLE_GROUPS, EXERCISE_CATEGORIES,
        MEAL_CATS, ACTIVITY_LEVELS, CALORIE_GOALS, MACRO_PRESETS, MUSCLE_COLORS,
        DEFAULT_SETTINGS, DEFAULT_TEMPLATES, DEFAULT_FAVORITES,
      });
    }
