// @desc: פונקציה לרישום פעולות
function logAction(actionType) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] פעולה: ${actionType}`);

  // אם יש מערכת אנליטיקס
  if (window.analytics) {
    analytics.track(actionType);
  }
}

// @desc: פונקציה לבדיקת תמיכה בדפדפן
function checkBrowserSupport() {
  const features = {
    localStorage: typeof Storage !== 'undefined',
    promises: typeof Promise !== 'undefined',
    fetch: typeof fetch !== 'undefined',
  };

  console.log('תמיכת דפדפן:', features);
  return features;
}

// @desc: פונקציה לעיצוב תאריכים
function formatDate(date) {
  return date.toLocaleDateString('he-IL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// @desc: פונקציה לאימות קלט
function validateInput(input, type) {
  switch (type) {
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input);
    case 'phone':
      return /^[0-9-+\s()]+$/.test(input);
    default:
      return input.length > 0;
  }
}

// @desc: פונקציה ליצירת מזהה ייחודי
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// @desc: פונקציה לקבלת פרמטרים מה-URL
function getUrlParameters() {
  const params = {};
  const searchParams = new URLSearchParams(window.location.search);

  for (const [key, value] of searchParams) {
    params[key] = value;
  }

  return params;
}

// אתחול כלים
document.addEventListener('DOMContentLoaded', () => {
  checkBrowserSupport();
  const params = getUrlParameters();
  if (Object.keys(params).length > 0) {
    console.log('פרמטרי URL:', params);
  }
});
