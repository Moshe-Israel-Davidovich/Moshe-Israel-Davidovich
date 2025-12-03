const fs = require('fs').promises;

class FileWriter {
  async writeGraph(graph, outputPath) {
    try {
      const jsonString = JSON.stringify(graph, null, 2);
      await fs.writeFile(outputPath, jsonString, 'utf8');
    } catch (error) {
      throw new Error(`Failed to write graph file: ${error.message}`);
    }
  }

  async writeJSON(data, outputPath) {
    try {
      const jsonString = JSON.stringify(data, null, 2);
      await fs.writeFile(outputPath, jsonString, 'utf8');
    } catch (error) {
      throw new Error(`Failed to write JSON file: ${error.message}`);
    }
  }
}

module.exports = FileWriter;
