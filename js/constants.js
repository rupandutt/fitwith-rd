export default function registerConstants(App) {
      const STORAGE_KEY = 'fitwith_rd_state_v4';
      const DEPLOY_CFG = window.__FITWITH_CONFIG__ || null;
      const APP_ID = DEPLOY_CFG?.appId || (typeof __app_id !== 'undefined' ? __app_id : 'fitwith-rd-default');
      const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Core', 'Cardio', 'Full Body'];
      const EXERCISE_CATEGORIES = ['Compound Push', 'Compound Pull', 'Lower Body', 'Isolation', 'Core / Stability', 'Cardio / Conditioning'];
      const MEAL_CATS = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Pre/Post Workout'];
      const GOAL_PROFILES = {
        fat_loss_muscle: { label: 'Losing weight from muscle & fat', info: 'Calorie Deficit', proteinMultiplier: 1.2 },
        fat_loss_high_protein: { label: 'Losing more fat and less from muscle', info: 'Calorie Deficit + High Protein Diet', proteinMultiplier: 1.6 },
        fat_loss_muscle_building: { label: 'Losing fat and building muscle', info: 'Calorie Deficit + High Protein Diet + Lifting Weights', proteinMultiplier: 1.6 },
      };
      const MUSCLE_COLORS = {
        Chest: '#F43F5E', Back: '#0EA5E9', Shoulders: '#F59E0B', Biceps: '#8B5CF6',
        Triceps: '#EC4899', Legs: '#10B981', Core: '#14B8A6', Cardio: '#EF4444', 'Full Body': '#6366F1',
      };
      const DEFAULT_SETTINGS = {
        startWeight: 82.0, targetWeight: 74.0, dailyCalories: 2100,
        heightCm: null, age: null, sex: 'unspecified', activityLevel: 'moderate',
        goalProfile: 'fat_loss_muscle', targetWeightManual: false, dailyCaloriesManual: false,
        manualMacros: { protein: null, carbs: null, fat: null },
        weighInDay: 0, waterBottleMl: 750, waterGoalBottles: 4, stepsGoal: 9000, sleepGoal: 7.5,
        modules: { water: true, steps: true, sleep: true }, theme: 'light',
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
        { id: 'fav-1', name: 'Whey Isolate + 1 Banana', category: 'Pre/Post Workout', calories: 225, protein: 26, carbs: 28, fat: 2 },
        { id: 'fav-2', name: '3 Whole Eggs + 2 Sourdough Toast', category: 'Breakfast', calories: 430, protein: 24, carbs: 36, fat: 20 },
        { id: 'fav-3', name: '200g Grilled Chicken + 150g Rice + Greens', category: 'Lunch', calories: 560, protein: 52, carbs: 54, fat: 11 },
      ];
      Object.assign(App, {
        STORAGE_KEY, DEPLOY_CFG, APP_ID, DAYS_OF_WEEK, MUSCLE_GROUPS, EXERCISE_CATEGORIES,
        MEAL_CATS, GOAL_PROFILES, MUSCLE_COLORS, DEFAULT_SETTINGS, DEFAULT_TEMPLATES, DEFAULT_FAVORITES,
      });
    }
