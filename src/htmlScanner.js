const { parse } = require('node-html-parser');

class HTMLScanner {
  constructor() {
    this.elements = [];
  }

  scan(content, filePath, fileNodeId, nodeIdCounter) {
    this.elements = [];
    const root = parse(content, { comment: true });

    // Find all elements with ID
    this.traverse(root, filePath, fileNodeId, nodeIdCounter);

    return { elements: this.elements };
  }

  traverse(node, filePath, fileNodeId, nodeIdCounter) {
    if (node.nodeType === 1) { // Element
      const id = node.getAttribute('id');
      if (id) {
         // Look for description in previous sibling if it is a comment
         let description = undefined;

         // Using childNodes array of parent to iterate backwards, because previousSibling seems unreliable in some contexts with node-html-parser or I am misusing it.
         // But I have 'node', I need its parent.
         const parent = node.parentNode;
         if (parent) {
             const index = parent.childNodes.indexOf(node);
             if (index > 0) {
                 for (let i = index - 1; i >= 0; i--) {
                     const prev = parent.childNodes[i];
                     if (prev.nodeType === 8) { // Comment
                        const text = prev.innerText || prev.rawText;
                        const match = text.match(/@desc:\s*(.+)/);
                        if (match) {
                            description = match[1].trim();
                            if (description.endsWith('-->')) {
                                description = description.substring(0, description.length - 3).trim();
                            }
                            break;
                        }
                        break;
                     } else if (prev.nodeType === 3) { // Text
                        if (prev.text.trim().length > 0) {
                            break;
                        }
                     } else {
                         break;
                     }
                 }
             }
         }

         this.elements.push({
           tagName: node.tagName,
           id: id,
           filePath,
           fileNodeId,
           description
         });
      }
    }

    for (const child of node.childNodes) {
      this.traverse(child, filePath, fileNodeId, nodeIdCounter);
    }
  }
}

module.exports = HTMLScanner;
