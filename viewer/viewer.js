class ProjectVisualizerUI {
  constructor() {
    this.network = null;
    this.data = null;
    this.filteredGroups = new Set(['file', 'function', 'element', 'style']);
    this.init();
  }

  init() {
    document.getElementById('loadBtn').onclick = () => this.fileInput.click();
    this.fileInput = document.getElementById('fileInput');
    this.fileInput.onchange = (e) => this.loadFile(e.target.files[0]);

    document.getElementById('layoutSelect').onchange = (e) => {
      this.layout = e.target.value;
      if (this.network) this.draw();
    };

    document.getElementById('searchInput').oninput = (e) =>
      this.search(e.target.value);
    ['filterFiles', 'filterFuncs', 'filterElems', 'filterStyles'].forEach(
      (id) => {
        document.getElementById(id).onclick = () => this.toggleFilter(id);
      }
    );

    document.getElementById('fitBtn').onclick = () =>
      this.network && this.network.fit();
    document.getElementById('closeInfo').onclick = () => this.hideInfo();

    // Redraw on window resize
    window.onresize = () => this.network && this.network.redraw();

    // Drag and Drop support
    const dropZone = document.body;

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      dropZone.style.backgroundColor = 'rgba(0,0,0,0.05)';
    });

    dropZone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.style.backgroundColor = '';
    });

    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.style.backgroundColor = '';

      const files = e.dataTransfer.files;
      if (files.length > 0) {
        this.loadFile(files[0]);
      }
    });
  }

  loadFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        this.data = JSON.parse(reader.result);
        this.draw();
      } catch (err) {
        alert('שגיאה בטעינת JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  draw() {
    const nodes = this.data.nodes
      .filter((n) => this.filteredGroups.has(n.type))
      .map((n) => this.toVisNode(n));
    const edges = this.data.edges.map((e) => this.toVisEdge(e));

    const container = document.getElementById('graph');
    container.innerHTML = '';

    const ds = { nodes: new vis.DataSet(nodes), edges: new vis.DataSet(edges) };
    const opts = {
      layout:
        this.layout === 'hierarchical'
          ? { hierarchical: { enabled: true, direction: 'DU' } }
          : { hierarchical: false, randomSeed: 1 },
      groups: {
        file: { shape: 'database', color: '#2c3e50' },
        function: { shape: 'box', color: '#1e88e5' },
        element: { shape: 'ellipse', color: '#8e24aa' },
        style: { shape: 'circle', color: '#f4511e' },
      },
      nodes: { font: { size: 14 }, scaling: { min: 20, max: 60 } },
      edges: { smooth: true, font: { size: 12 } },
      interaction: { hover: true, navigationButtons: true },
    };

    this.network = new vis.Network(container, ds, opts);
    this.network.on('click', (params) => {
      if (params.nodes.length) this.showInfo(params.nodes[0]);
    });
  }

  toVisNode(n) {
    return {
      id: n.id,
      label: n.relativePath || n.label,
      group: n.type,
      title: n.description || n.label,
      font: { size: n.type === 'file' ? 16 : 14 },
    };
  }

  toVisEdge(e) {
    const colors = {
      containment: '#bbb',
      'function-call': '#1e88e5',
      'dom-manipulation': '#8e24aa',
      styling: '#f4511e',
      'file-relationship': '#546e7a',
    };
    return {
      from: e.from,
      to: e.to,
      label: e.label,
      color: colors[e.type] || '#666',
      arrows: 'to',
      font: { size: 12 },
    };
  }

  toggleFilter(id) {
    const map = {
      filterFiles: 'file',
      filterFuncs: 'function',
      filterElems: 'element',
      filterStyles: 'style',
    };
    const g = map[id];
    if (this.filteredGroups.has(g)) this.filteredGroups.delete(g);
    else this.filteredGroups.add(g);
    this.draw();
  }

  search(q) {
    if (!this.network) return;
    const lower = q.trim().toLowerCase();
    if (!lower) return this.network.unselectAll();
    const matches = this.data.nodes
      .filter((n) => (n.relativePath || n.label).toLowerCase().includes(lower))
      .map((n) => n.id);
    this.network.selectNodes(matches);
    if (matches.length) this.network.focus(matches[0], { scale: 1.2 });
  }

  showInfo(nodeId) {
    const n = this.data.nodes.find((x) => x.id === nodeId);
    if (!n) return;
    document.getElementById('infoTitle').textContent =
      n.relativePath || n.label;
    document.getElementById('infoDesc').textContent = n.description || '';
    const ul = document.getElementById('infoList');
    ul.innerHTML = '';
    // list all edges
    this.data.edges.forEach((e) => {
      if (e.from === nodeId || e.to === nodeId) {
        const other = e.from === nodeId ? e.to : e.from;
        const x = this.data.nodes.find((m) => m.id === other);
        const li = document.createElement('li');
        li.textContent = `${e.label}: ${x.relativePath || x.label}`;
        ul.appendChild(li);
      }
    });
    document.getElementById('overlay').style.display = 'block';
    document.getElementById('infoModal').style.display = 'block';
  }

  hideInfo() {
    document.getElementById('overlay').style.display = 'none';
    document.getElementById('infoModal').style.display = 'none';
  }
}

window.addEventListener('DOMContentLoaded', () => new ProjectVisualizerUI());
