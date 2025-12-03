const fs = require('fs').promises;
const path = require('path');
const JavaScriptScanner = require('./jsScanner');
const HTMLScanner = require('./htmlScanner');

class Scanner {
  constructor() {
    this.nodes = [];
    this.edges = [];
    this.nodeIdCounter = 0;
    this.fileNodes = new Map(); // Track file nodes
    this.jsScanner = new JavaScriptScanner();
    this.htmlScanner = new HTMLScanner();

    this.allFunctions = []; // Store all functions globally
    this.allCalls = []; // Store all calls globally
    this.allDomManipulations = []; // Store all DOM manipulations
  }

  // Helper to escape special regex characters
  escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  async scanProject(projectPath) {
    this.nodes = [];
    this.edges = [];
    this.nodeIdCounter = 0;
    this.fileNodes.clear();
    this.allFunctions = [];
    this.allCalls = [];
    this.allDomManipulations = [];

    await this.scanDirectory(projectPath, projectPath);
    await this.findRelationships();

    return {
      nodes: this.nodes,
      edges: this.edges,
    };
  }

  async scanDirectory(dirPath, rootPath) {
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          if (
            !['node_modules', '.git', 'dist', 'build', 'viewer'].includes(
              entry.name
            )
          ) {
            await this.scanDirectory(fullPath, rootPath);
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name);
          if (['.js', '.html', '.css'].includes(ext)) {
            await this.scanFile(fullPath, ext, rootPath);
          }
        }
      }
    } catch (error) {
      console.warn(`⚠️  לא ניתן לסרוק תיקייה: ${dirPath} - ${error.message}`);
    }
  }

  async scanFile(filePath, extension, rootPath) {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const relativePath = path.relative(rootPath, filePath);

      // Extract file description from the top of the file
      const fileDescription = this.extractFileDescription(content, extension);

      // Create file node
      const fileNodeId = `file_${this.nodeIdCounter++}`;
      this.addNode({
        id: fileNodeId,
        label: relativePath,
        type: 'file',
        file: filePath,
        relativePath: relativePath,
        extension: extension,
        description: fileDescription,
        components: [], // Will store component IDs
      });

      this.fileNodes.set(filePath, fileNodeId);

      // Scan components within the file
      switch (extension) {
        case '.js':
          this.scanJavaScript(content, filePath, fileNodeId);
          break;
        case '.html':
          this.scanHTML(content, filePath, fileNodeId);
          break;
        case '.css':
          this.scanCSS(content, filePath, fileNodeId);
          break;
      }
    } catch (error) {
      console.warn(`⚠️  לא ניתן לקרוא קובץ: ${filePath} - ${error.message}`);
    }
  }

  extractFileDescription(content, extension) {
    const lines = content.split('\n').slice(0, 10); // Check first 10 lines

    for (const line of lines) {
      if (extension === '.js') {
        const match = line.match(/\/\/\s*@file-desc:\s*(.+)/);
        if (match) return match[1].trim();
      } else if (extension === '.html') {
        const match = line.match(/<!--\s*@file-desc:\s*(.+?)\s*-->/);
        if (match) return match[1].trim();
      } else if (extension === '.css') {
        const match = line.match(/\/\*\s*@file-desc:\s*(.+?)\s*\*\//);
        if (match) return match[1].trim();
      }
    }
    return undefined;
  }

  scanJavaScript(content, filePath, fileNodeId) {
    const result = this.jsScanner.scan(content, filePath, fileNodeId, this.nodeIdCounter);

    // Add nodes for functions
    for (const func of result.functions) {
      const nodeId = `js_func_${this.nodeIdCounter++}`;
      // Keep track of function name -> nodeId mapping for this file?
      // We will store it in the node itself.

      const node = {
        id: nodeId,
        label: func.name,
        type: 'function',
        file: filePath,
        parentFile: fileNodeId,
        description: func.description,
        start: func.start, // Useful for sorting/debug
      };

      this.addNode(node);
      this.allFunctions.push(node); // Store for global lookup

      this.addEdge({
        from: fileNodeId,
        to: nodeId,
        label: 'contains',
        type: 'containment',
      });

      const fileNode = this.nodes.find((n) => n.id === fileNodeId);
      if (fileNode) fileNode.components.push(nodeId);
    }

    // Collect calls and DOM manipulations to process later
    this.allCalls.push(...result.calls.map(c => ({...c, filePath})));
    this.allDomManipulations.push(...result.domManipulations.map(d => ({...d, filePath})));
  }

  scanHTML(content, filePath, fileNodeId) {
    const result = this.htmlScanner.scan(content, filePath, fileNodeId, this.nodeIdCounter);

    for (const el of result.elements) {
      const nodeId = `html_${el.id}_${this.nodeIdCounter++}`;

      this.addNode({
        id: nodeId,
        label: `${el.tagName}#${el.id}`,
        type: 'element',
        file: filePath,
        parentFile: fileNodeId,
        htmlId: el.id,
        description: el.description
      });

      this.addEdge({
        from: fileNodeId,
        to: nodeId,
        label: 'contains',
        type: 'containment',
      });

      const fileNode = this.nodes.find((n) => n.id === fileNodeId);
      if (fileNode) fileNode.components.push(nodeId);
    }
  }

  scanCSS(content, filePath, fileNodeId) {
    const selectorRegex = /(?:\/\*\s*@desc:\s*(.+?)\s*\*\/\s*)?#([\w-]+)\s*\{/gm;
    let match;
    while ((match = selectorRegex.exec(content)) !== null) {
      const description = match[1];
      const idValue = match[2];
      const nodeId = `css_${idValue}_${this.nodeIdCounter++}`;
      this.addNode({
        id: nodeId,
        label: `#${idValue}`,
        type: 'style',
        file: filePath,
        parentFile: fileNodeId,
        cssId: idValue,
        description: description || undefined,
      });

      this.addEdge({
        from: fileNodeId,
        to: nodeId,
        label: 'contains',
        type: 'containment',
      });

      const fileNode = this.nodes.find((n) => n.id === fileNodeId);
      if (fileNode) fileNode.components.push(nodeId);
    }
  }

  async findRelationships() {
    this.findFunctionCalls();
    this.findDOMManipulationsFromData();
    this.findCSSRelationships();
    this.findFileToFileRelationships();
  }

  findFunctionCalls() {
    // We have this.allCalls = [{ callerName, calleeName, filePath }]
    // We need to find the node for caller and callee.

    for (const call of this.allCalls) {
        // Find caller node: function with callerName in filePath
        const callerNode = this.allFunctions.find(f => f.label === call.callerName && f.file === call.filePath);
        if (!callerNode) continue; // Should not happen if parser is correct, unless top level call which we might have skipped storing caller for

        // Find callee node(s).
        // 1. Check in same file
        let calleeNodes = this.allFunctions.filter(f => f.label === call.calleeName && f.file === call.filePath);

        // 2. If not found, check globally (naive module resolution)
        if (calleeNodes.length === 0) {
            calleeNodes = this.allFunctions.filter(f => f.label === call.calleeName);
        }

        for (const targetFunction of calleeNodes) {
             this.addEdge({
              from: callerNode.id,
              to: targetFunction.id,
              label: 'calls',
              type: 'function-call',
            });
        }
    }
  }

  findDOMManipulationsFromData() {
      // this.allDomManipulations = [{ functionName, elementId, filePath }]
      const htmlNodes = this.nodes.filter((node) => node.type === 'element');

      for (const domOp of this.allDomManipulations) {
           // Find function node
           const funcNode = this.allFunctions.find(f => f.label === domOp.functionName && f.file === domOp.filePath);
           if (!funcNode) continue;

           // Find HTML node with ID.
           // Since IDs should be unique in DOM but here we scan multiple files...
           // We might need to guess which HTML file is being manipulated.
           // For now, link to ANY html element with that ID.

           const targetHtmlNodes = htmlNodes.filter(n => n.htmlId === domOp.elementId);

           for (const htmlNode of targetHtmlNodes) {
               this.addEdge({
                from: funcNode.id,
                to: htmlNode.id,
                label: 'manipulates',
                type: 'dom-manipulation',
              });
           }
      }
  }

  findCSSRelationships() {
    const cssNodes = this.nodes.filter((node) => node.type === 'style');
    const htmlNodes = this.nodes.filter((node) => node.type === 'element');
    for (const cssNode of cssNodes) {
      for (const htmlNode of htmlNodes) {
        if (cssNode.cssId === htmlNode.htmlId) {
          this.addEdge({
            from: htmlNode.id,
            to: cssNode.id,
            label: 'styled-by',
            type: 'styling',
          });
        }
      }
    }
  }

  findFileToFileRelationships() {
    // Find relationships between files based on their components
    const componentEdges = this.edges.filter((e) => e.type !== 'containment');

    for (const edge of componentEdges) {
      const fromNode = this.nodes.find((n) => n.id === edge.from);
      const toNode = this.nodes.find((n) => n.id === edge.to);

      if (fromNode && toNode && fromNode.parentFile && toNode.parentFile) {
        if (fromNode.parentFile !== toNode.parentFile) {
          // Add file-to-file edge if not exists
          const fileEdgeExists = this.edges.some(
            (e) =>
              e.from === fromNode.parentFile &&
              e.to === toNode.parentFile &&
              e.type === 'file-relationship'
          );

          if (!fileEdgeExists) {
            this.addEdge({
              from: fromNode.parentFile,
              to: toNode.parentFile,
              label: 'uses',
              type: 'file-relationship',
            });
          }
        }
      }
    }
  }

  addNode(node) {
    this.nodes.push(node);
  }

  addEdge(edge) {
    const exists = this.edges.some(
      (existing) =>
        existing.from === edge.from &&
        existing.to === edge.to &&
        existing.type === edge.type
    );
    if (!exists) {
      this.edges.push(edge);
    }
  }
}

module.exports = Scanner;
