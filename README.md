# Project Visualizer

כלי שורת פקודה (CLI) ב-Node.js שסורק פרויקטי קוד ויוצר מפה ויזואלית אינטראקטיבית של המבנה שלהם.

## מה הכלי עושה?

הכלי סורק קבצי JavaScript, HTML ו-CSS בפרויקט ומזהה:

- **פונקציות JavaScript** - כל הפונקציות בקוד
- **אלמנטי HTML** - אלמנטים עם מאפיין `id`
- **סלקטורי CSS** - סלקטורים המשתמשים ב-`#id`

לאחר מכן הוא מזהה קשרים ביניהם:

- **Calls** - פונקציה קוראת לפונקציה אחרת
- **Manipulates** - קוד JavaScript מניפולטיבי אלמנט HTML
- **Styled-by** - אלמנט HTML מקושר לסלקטור CSS

## התקנה

1. **וודא שיש לך Node.js מותקן** (גרסה 12 ומעלה)
   node --version
   npm --version
2. **העתק את כל הקבצים** לתיקייה חדשה:
   project-visualizer/
   ├── package.json
   ├── README.md
   ├── src/
   │ ├── main.js
   │ ├── scanner.js
   │ └── fileWriter.js
   ├── viewer/
   │ ├── viewer.html
   │ └── viewer.js
   └── demo-project/
   ├── index.html
   ├── css/
   │ └── style.css
   └── js/
   ├── main.js
   └── utils.js
3. **התקן תלויות**:
   cd project-visualizer
   npm install

## שימוש

### סריקה בסיסית

node src/main.js path/to/your/project

### סריקה עם מצב Watch (מעקב אחר שינויים)

node src/main.js path/to/your/project --watch

### בדיקה עם הדוגמא

node src/main.js demo-project

## צפייה בתוצאות

1. **פתח את `viewer/viewer.html` בדפדפן**
2. **לחץ על "טען graph.json"** או גרור את הקובץ לדפדפן
3. **חקור את הגרף**:
   - לחץ על רכיבים לראות פרטים
   - שנה סוג הפריסה (היררכית/רשת/מעגלית)
   - השתמש ב"התאם לגודל" כדי לראות את כל הגרף

## צבעי הגרף

- **כחול** 🔵 - פונקציות JavaScript
- **סגול** 🟣 - אלמנטי HTML
- **כתום** 🟠 - סלקטורי CSS

## הוספת תיאורים (אופציונלי)

ניתן להוסיף תיאורים לרכיבים:

### JavaScript

// @desc: פונקציה לטיפול בלחיצות
function handleClick() {
// קוד...
}

### HTML

<!-- @desc: כפתור להגשת טופס -->

<button id="submitBtn">שלח</button>

### CSS

/_ @desc: סגנון לכותרת ראשית _/
#mainTitle {
color: blue;
}

## פתרון בעיות

### "Cannot find module 'chokidar'"

npm install

### "שגיאה בסריקה"

- וודא שהנתיב לפרויקט נכון
- בדק שיש לך הרשאות קריאה לקבצים
- וודא שיש קבצי .js, .html או .css בפרויקט

### הגרף לא נטען

- וודא שקובץ `graph.json` נוצר בתיקיית הפרויקט
- בדק את הקונסול בדפדפן לשגיאות
- נסה לרענן את הדפדפן

### מצב Watch לא עובד

- וודא שהתקנת את chokidar: `npm install chokidar`
- בדק שיש לך הרשאות לתיקייה

## דוגמאות נוספות

### סריקת פרויקט ספציפי

node src/main.js C:\Users\YourName\MyProject
node src/main.js /home/user/myproject
node src/main.js ../other-project

### הפעלה ברקע עם מצב Watch

node src/main.js my-project --watch &

## מבנה פלט (graph.json)

{
"nodes": [
{
"id": "js_func_0",
"label": "initApp",
"type": "function",
"file": "js/main.js",
"description": "פונקציית אתחול ראשית"
}
],
"edges": [
{
"from": "js_func_0",
"to": "js_func_1",
"label": "calls",
"type": "function-call"
}
]
}

## טיפים

1. **הפעל סריקה לפני שינויים גדולים** כדי לעקוב אחר האבולוציה של הפרויקט
2. **השתמש במצב Watch בפיתוח** לעדכון אוטומטי
3. **הוסף תיאורים לפונקציות חשובות** לתיעוד טוב יותר
4. **השתמש בפריסות שונות** למטרות שונות:
   - היררכית: לראות זרימת קריאות
   - רשת חופשית: לחקור קשרים מורכבים
   - מעגלית: לפרויקטים קטנים

## פיתוח נוסף

הכלי בנוי מודולרית ומאפשר הרחבות:

- `scanner.js` - לוגיקת הסריקה
- `fileWriter.js` - כתיבת קבצים
- `viewer.js` - ממשק המשתמש

---

**זה הכל! הכלי מוכן לשימוש 🚀**

אם יש שגיאות או שאלות, בדק את הקונסול ואת קבצי הלוג.
