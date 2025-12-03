const fs = require('fs');
const path = require('path');
const chokidar = require('chokidar');
const Scanner = require('./scanner');
const FileWriter = require('./fileWriter');

class ProjectVisualizer {
  constructor() {
    this.scanner = new Scanner();
    this.fileWriter = new FileWriter();
  }

  async run(projectPath, options = {}) {
    const { watch } = options;

    console.log(`📂 סורק פרויקט ב: ${projectPath}`);

    if (!fs.existsSync(projectPath)) {
      console.error(`❌ התיקייה לא נמצאה: ${projectPath}`);
      process.exit(1);
    }

    // Initial scan
    await this.scanAndWrite(projectPath);

    if (watch) {
      console.log('👁️  מצב Watch מופעל - מאזין לשינויים...');
      const watcher = chokidar.watch(projectPath, {
        ignored: [/node_modules/, /\.git/, /graph\.json/],
        persistent: true,
      });

      watcher
        .on('change', async (filePath) => {
          if (this.isRelevantFile(filePath)) {
            console.log(`🔄 קובץ שונה: ${filePath}`);
            await this.scanAndWrite(projectPath);
          }
        })
        .on('add', async (filePath) => {
          if (this.isRelevantFile(filePath)) {
            console.log(`➕ קובץ חדש נוסף: ${filePath}`);
            await this.scanAndWrite(projectPath);
          }
        })
        .on('unlink', async (filePath) => {
          if (this.isRelevantFile(filePath)) {
            console.log(`🗑️  קובץ נמחק: ${filePath}`);
            await this.scanAndWrite(projectPath);
          }
        });
    }
  }

  async scanAndWrite(projectPath) {
    try {
      console.log('🔍 מתחיל סריקה...');
      const graph = await this.scanner.scanProject(projectPath);
      await this.fileWriter.writeGraph(
        graph,
        path.join(projectPath, 'graph.json')
      );

      console.log(`✅ סריקה הושלמה!`);
      console.log(
        `📊 נמצאו: ${graph.nodes.length} רכיבים, ${graph.edges.length} קשרים`
      );
      console.log(
        `📄 graph.json נוצר ב: ${path.join(projectPath, 'graph.json')}`
      );
      console.log(`👁️  לצפייה בגרף, פתח את viewer/viewer.html בדפדפן`);
    } catch (error) {
      console.error('❌ שגיאה בסריקה:', error.message);
    }
  }

  isRelevantFile(filePath) {
    const ext = path.extname(filePath);
    return ['.js', '.html', '.css'].includes(ext);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log('🔧 שימוש:');
  console.log('  node src/main.js <path-to-project>         # סריקה רגילה');
  console.log('  node src/main.js <path-to-project> --watch # מצב watch');
  console.log('');
  console.log('דוגמה:');
  console.log('  node src/main.js demo-project');
  console.log('  node src/main.js ../my-project --watch');
  process.exit(1);
}

const projectPath = args[0];
const watch = args.includes('--watch');

// Run the visualizer
const visualizer = new ProjectVisualizer();
visualizer.run(projectPath, { watch }).catch(console.error);
