const fs = require('fs').promises;
const path = require('path');

class Scanner {
  constructor() {
    this.nodes = [];
    this.edges = [];
    this.nodeIdCounter = 0;
    this.fileNodes = new Map(); // Track file nodes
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

  // Returns code with comments and strings replaced by spaces
  stripCommentsAndStrings(content) {
    let output = '';
    let i = 0;
    let inString = false;
    let stringChar = '';
    let inComment = false;
    let inBlockComment = false;

    while (i < content.length) {
      const char = content[i];
      const nextChar = content[i + 1];

      if (inComment) {
        if (char === '\n') {
          inComment = false;
          output += char;
        } else {
          output += ' ';
        }
        i++;
        continue;
      }

      if (inBlockComment) {
        if (char === '*' && nextChar === '/') {
          inBlockComment = false;
          output += '  '; // replace */
          i += 2;
        } else {
          if (char === '\n') output += char; // preserve lines
          else output += ' ';
          i++;
        }
        continue;
      }

      if (inString) {
        if (char === '\\') {
          output += '  '; // skip escaped
          i += 2;
        } else if (char === stringChar) {
          inString = false;
          output += ' ';
          i++;
        } else {
          if (char === '\n') output += char;
          else output += ' ';
          i++;
        }
        continue;
      }

      // Start of comment?
      if (char === '/' && nextChar === '/') {
        inComment = true;
        output += '  ';
        i += 2;
        continue;
      }
      if (char === '/' && nextChar === '*') {
        inBlockComment = true;
        output += '  ';
        i += 2;
        continue;
      }

      // Start of string?
      if (char === '"' || char === "'" || char === '`') {
        inString = true;
        stringChar = char;
        output += ' ';
        i++;
        continue;
      }

      output += char;
      i++;
    }
    return output;
  }

  // Improved extractor using the same state logic concept but for brace counting
  extractFunctionBody(content, startIndex) {
    let braceCount = 0;
    let inString = false;
    let stringChar = '';
    let inComment = false;
    let inBlockComment = false;
    let foundStart = false;
    let bodyStart = -1;

    for (let i = startIndex; i < content.length; i++) {
      const char = content[i];
      const nextChar = content[i + 1];

      if (inComment) {
        if (char === '\n') inComment = false;
        continue;
      }
      if (inBlockComment) {
        if (char === '*' && nextChar === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }
      if (inString) {
        if (char === '\\') {
          i++;
        } else if (char === stringChar) {
          inString = false;
        }
        continue;
      }

      if (char === '/' && nextChar === '/') {
        inComment = true;
        i++;
        continue;
      }
      if (char === '/' && nextChar === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (char === '"' || char === "'" || char === '`') {
        inString = true;
        stringChar = char;
        continue;
      }

      if (char === '{') {
        if (!foundStart) {
          foundStart = true;
          bodyStart = i;
        }
        braceCount++;
      } else if (char === '}') {
        if (foundStart) {
          braceCount--;
          if (braceCount === 0) {
            return content.substring(bodyStart, i + 1);
          }
        }
      }
    }
    return '';
  }

  scanJavaScript(content, filePath, fileNodeId) {
    // 1. Function declarations and expressions
    const functionRegex =
      /(?:\/\/\s*@desc:\s*(.+?)\s*\n)?(?:function\s+([\w$]+)\s*\(|const\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function|\()|let\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function|\()|var\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function|\()|(?:^|\s)([\w$]+)\s*:\s*(?:async\s*)?function)/gm;
    let match;
    while ((match = functionRegex.exec(content)) !== null) {
      const description = match[1];
      const functionName =
        match[2] || match[3] || match[4] || match[5] || match[6];
      if (functionName) {
        this.addFunctionNode(functionName, content, match.index, filePath, fileNodeId, description);
      }
    }

    // 2. Arrow functions
    const arrowFunctionRegex =
      /(?:\/\/\s*@desc:\s*(.+?)\s*\n)?(?:const\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\(.+?\)|\w+)\s*=>|let\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\(.+?\)|\w+)\s*=>|var\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\(.+?\)|\w+)\s*=>)/gm;
    while ((match = arrowFunctionRegex.exec(content)) !== null) {
      const description = match[1];
      const functionName = match[2] || match[3] || match[4];
      if (functionName) {
        this.addFunctionNode(functionName, content, match.index, filePath, fileNodeId, description);
      }
    }

    // 3. Class Methods (Basic support)
    // Matches: method() { or async method() {
    // Excludes: if, for, while, switch, catch, function, return keywords to avoid control structures
    const methodRegex = /(?:^|\s)(?!if|for|while|switch|catch|function|return)(?:async\s+)?([a-zA-Z0-9_$]+)\s*\([^)]*\)\s*\{/gm;
    while ((match = methodRegex.exec(content)) !== null) {
        const functionName = match[1];
        if (functionName) {
             this.addFunctionNode(functionName, content, match.index, filePath, fileNodeId, undefined);
        }
    }
  }

  addFunctionNode(name, content, index, filePath, fileNodeId, description) {
    const bodyContent = this.extractFunctionBody(content, index);
    if (!bodyContent) return; // Skip if no body found

    const cleanBody = this.stripCommentsAndStrings(bodyContent);
    const nodeId = `js_func_${this.nodeIdCounter++}`;

    this.addNode({
      id: nodeId,
      label: name,
      type: 'function',
      file: filePath,
      parentFile: fileNodeId,
      description: description || undefined,
      rawBody: bodyContent,  // For DOM detection (needs strings)
      cleanBody: cleanBody   // For Call detection (ignores strings)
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

  scanHTML(content, filePath, fileNodeId) {
    const elementRegex =
      /(?:<!--\s*@desc:\s*(.+?)\s*-->\s*)?<(\w+)[^>]*\sid\s*=\s*['"]([\w-]+)['"][^>]*>/gi;
    let match;
    while ((match = elementRegex.exec(content)) !== null) {
      const description = match[1];
      const tagName = match[2];
      const idValue = match[3];
      const nodeId = `html_${idValue}_${this.nodeIdCounter++}`;
      this.addNode({
        id: nodeId,
        label: `${tagName}#${idValue}`,
        type: 'element',
        file: filePath,
        parentFile: fileNodeId,
        htmlId: idValue,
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
    await this.findFunctionCalls();
    await this.findDOMManipulations();
    this.findCSSRelationships();
    this.findFileToFileRelationships();
  }

  async findFunctionCalls() {
    const functionNodes = this.nodes.filter((node) => node.type === 'function');
    for (const functionNode of functionNodes) {
      this.findCallsInFunction(functionNode, functionNodes);
    }
  }

  findCallsInFunction(callerNode, allFunctions) {
    if (!callerNode.cleanBody) return;

    const content = callerNode.cleanBody; // Use CLEAN content
    for (const targetFunction of allFunctions) {
      if (targetFunction.id === callerNode.id) continue;

      const safeLabel = this.escapeRegExp(targetFunction.label);
      const callRegex = new RegExp(`(?:^|[^a-zA-Z0-9_$])${safeLabel}\\s*\\(`, 'g');

      if (callRegex.test(content)) {
        this.addEdge({
          from: callerNode.id,
          to: targetFunction.id,
          label: 'calls',
          type: 'function-call',
        });
      }
    }
  }

  async findDOMManipulations() {
    const jsNodes = this.nodes.filter((node) => node.type === 'function');
    const htmlNodes = this.nodes.filter((node) => node.type === 'element');
    for (const jsNode of jsNodes) {
      if (!jsNode.rawBody) continue;

      const content = jsNode.rawBody; // Use RAW content (needs strings)
      for (const htmlNode of htmlNodes) {
        const safeId = this.escapeRegExp(htmlNode.htmlId);
        const getElementRegex = new RegExp(
          `getElementById\\s*\\(\\s*['"]${safeId}['"]\\s*\\)|querySelector\\s*\\(\\s*['"]\\#${safeId}['"]\\s*\\)`,
          'g'
        );
        if (getElementRegex.test(content)) {
          this.addEdge({
            from: jsNode.id,
            to: htmlNode.id,
            label: 'manipulates',
            type: 'dom-manipulation',
          });
        }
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
