const acorn = require('acorn');
const walk = require('acorn-walk');

class JavaScriptScanner {
  constructor() {
    this.functions = [];
    this.calls = [];
    this.domManipulations = [];
  }

  scan(content, filePath, fileNodeId, nodeIdCounter) {
    this.functions = [];
    this.calls = [];
    this.domManipulations = [];

    let ast;
    try {
      ast = acorn.parse(content, {
        ecmaVersion: 2022,
        sourceType: 'module',
        locations: true,
        onComment: []
      });
    } catch (e) {
      console.warn(`Failed to parse JS file ${filePath}: ${e.message}`);
      // Fallback or just return empty results
      return { functions: [], calls: [], domManipulations: [] };
    }

    const self = this;
    const ancestorStack = [];

    // Custom walker to keep track of parent function
    const customVisitor = {
      FunctionDeclaration(node, state, ancestors) {
        self.handleFunction(node, content, filePath, fileNodeId, nodeIdCounter, ancestors);
      },
      FunctionExpression(node, state, ancestors) {
         // Check if it's assigned to a variable or property
         self.handleFunction(node, content, filePath, fileNodeId, nodeIdCounter, ancestors);
      },
      ArrowFunctionExpression(node, state, ancestors) {
        self.handleFunction(node, content, filePath, fileNodeId, nodeIdCounter, ancestors);
      },
      CallExpression(node, state, ancestors) {
        self.handleCall(node, content, ancestors);
      }
    };

    walk.ancestor(ast, customVisitor);

    return {
      functions: this.functions,
      calls: this.calls,
      domManipulations: this.domManipulations
    };
  }

  handleFunction(node, content, filePath, fileNodeId, nodeIdCounter, ancestors) {
    let functionName = node.id ? node.id.name : null;

    // Try to infer name for expressions
    if (!functionName) {
      // Look at parent
      const parent = ancestors[ancestors.length - 2];
      if (parent && parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
        functionName = parent.id.name;
      } else if (parent && parent.type === 'AssignmentExpression' && parent.left.type === 'Identifier') {
        functionName = parent.left.name;
      } else if (parent && parent.type === 'Property' && parent.key.type === 'Identifier') {
        functionName = parent.key.name;
      } else if (parent && parent.type === 'MethodDefinition' && parent.key.type === 'Identifier') {
         functionName = parent.key.name;
      }
    }

    if (functionName) {
      // Extract JSDoc or comments before the function if possible (not easy with simple acorn parse,
      // but we can try to find comments in the source range before)
      // For now, skipping description extraction or keeping it simple.
      // The original code used regex to find @desc.
      // We can implement a simple lookbehind in content for comments.

      const description = this.extractDescription(content, node.start);

      this.functions.push({
        name: functionName,
        start: node.start,
        end: node.end,
        filePath,
        fileNodeId,
        description
      });
    }
  }

  handleCall(node, content, ancestors) {
    // Check if we are inside a function
    const parentFunction = this.findParentFunction(ancestors);

    // Function Call
    if (node.callee.type === 'Identifier') {
      const calleeName = node.callee.name;
      if (parentFunction) {
        this.calls.push({
          callerName: parentFunction,
          calleeName: calleeName
        });
      }
    } else if (node.callee.type === 'MemberExpression') {
       // Check for DOM manipulation: document.getElementById, etc.
       const object = node.callee.object;
       const property = node.callee.property;

       if (property.type === 'Identifier') {
         const method = property.name;
         if (method === 'getElementById' || method === 'querySelector') {
           // We care about the argument
           if (node.arguments.length > 0 && (node.arguments[0].type === 'Literal')) {
             let idValue = node.arguments[0].value;
             if (method === 'querySelector') {
               if (idValue.startsWith('#')) {
                 idValue = idValue.substring(1);
               } else {
                 // Not an ID selector
                 return;
               }
             }

             if (parentFunction) {
               this.domManipulations.push({
                 functionName: parentFunction,
                 elementId: idValue,
                 type: 'manipulates'
               });
             }
           }
         }
       }
    }
  }

  findParentFunction(ancestors) {
    // Iterate backwards
    for (let i = ancestors.length - 1; i >= 0; i--) {
      const node = ancestors[i];
      if (['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)) {
        // We found the function node, now we need its name.
        // We can reuse the logic from handleFunction but we don't have the full context here easily
        // without re-inferring.
        // Or we can rely on the fact that we processed functions already? No, this is single pass.

        if (node.id && node.id.name) return node.id.name;

        // Infer from parent of the function node
        const parent = ancestors[i - 1];
        if (parent) {
             if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
                return parent.id.name;
              } else if (parent.type === 'AssignmentExpression' && parent.left.type === 'Identifier') {
                return parent.left.name;
              } else if (parent.type === 'Property' && parent.key.type === 'Identifier') {
                return parent.key.name;
              } else if (parent.type === 'MethodDefinition' && parent.key.type === 'Identifier') {
                 return parent.key.name;
              }
        }
      }
    }
    return null;
  }

  extractDescription(content, startIndex) {
    // Scan backwards from startIndex for comments
    const lines = content.substring(0, startIndex).split('\n');
    // Check the last few lines
    for (let i = lines.length - 1; i >= Math.max(0, lines.length - 5); i--) {
      const line = lines[i].trim();
      const match = line.match(/\/\/\s*@desc:\s*(.+)/);
      if (match) return match[1].trim();
    }
    return undefined;
  }
}

module.exports = JavaScriptScanner;
