// @desc: פונקציית אתחול ראשית
function initApp() {
  console.log('מאתחל אפליקציה...');
  setupEventListeners();
  showWelcomeMessage();
}

// @desc: הגדרת מאזיני אירועים
function setupEventListeners() {
  const actionButton = document.getElementById('actionButton');
  const secondButton = document.getElementById('secondButton');

  if (actionButton) {
    actionButton.addEventListener('click', handleButtonClick);
  }

  if (secondButton) {
    secondButton.addEventListener('click', handleSecondButtonClick);
  }
}

// @desc: פונקציה לטיפול בלחיצה על הכפתור הראשי
function handleButtonClick() {
  showMessage('כפתור נלחץ!');
  updateTitle('הכותרת עודכנה!');
  logAction('button_click');
}

// @desc: פונקציה לטיפול בלחיצה על הכפתור השני
function handleSecondButtonClick() {
  showMessage('כפתור שני נלחץ!');
  resetTitle();
}

// @desc: הצגת הודעה באזור ההודעות
function showMessage(message) {
  const messageArea = document.getElementById('messageArea');
  if (messageArea) {
    messageArea.textContent = message;
    messageArea.style.display = 'block';

    // הסתר אחרי 3 שניות
    setTimeout(() => {
      messageArea.style.display = 'none';
    }, 3000);
  }
}

// @desc: עדכון הכותרת הראשית
function updateTitle(newTitle) {
  const titleElement = document.getElementById('mainTitle');
  if (titleElement) {
    titleElement.textContent = newTitle;
  }
}

// @desc: איפוס הכותרת למצב המקורי
function resetTitle() {
  updateTitle('ברוכים הבאים לדוגמא');
}

// @desc: הצגת הודעת ברכה
function showWelcomeMessage() {
  setTimeout(() => {
    showMessage('ברוכים הבאים! הדוגמא מוכנה לשימוש.');
  }, 1000);
}

// אתחול כאשר הדף נטען
document.addEventListener('DOMContentLoaded', initApp);
