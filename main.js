/**
 * CyberTrace — Main JavaScript
 * ============================
 * Handles:
 *  - Matrix rain canvas animation
 *  - Navigation between sections
 *  - Graph state management (nodes, edges)
 *  - vis.js network rendering
 *  - API calls to Flask backend
 *  - Step-by-step infection animation
 *  - Chart.js risk charts
 *  - PDF report generation
 */

// ─────────────────────────────────────────────
//  STATE
// ─────────────────────────────────────────────
let nodes = [];       // {id, label}
let edges = [];       // {id, from, to, weight}
let nodeIdCounter = 0;
let edgeIdCounter = 0;

let network = null;       // vis.js main network
let miniNetwork = null;   // vis.js mini preview
let riskChart = null;     // Chart.js

let lastResult = null;    // Store last API result for PDF

// vis.js datasets
let visNodes = null;
let visEdges = null;

// ─────────────────────────────────────────────
//  MATRIX RAIN
// ─────────────────────────────────────────────
(function initMatrixRain() {
  const canvas = document.getElementById('matrix-rain');
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const chars = '01アイウエオカキクケコサシスセソタチツテトナニヌネノ'.split('');
  const fontSize = 12;
  let columns = Math.floor(canvas.width / fontSize);
  let drops = Array(columns).fill(1);

  function draw() {
    ctx.fillStyle = 'rgba(1, 4, 9, 0.05)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#00f5ff';
    ctx.font = `${fontSize}px Share Tech Mono`;

    drops.forEach((y, i) => {
      const char = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillText(char, i * fontSize, y * fontSize);
      if (y * fontSize > canvas.height && Math.random() > 0.975) drops[i] = 0;
      drops[i]++;
    });
  }
  setInterval(draw, 55);
})();

// ─────────────────────────────────────────────
//  NAVIGATION
// ─────────────────────────────────────────────
function navigateTo(sectionId) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

  const target = document.getElementById(sectionId);
  if (target) target.classList.add('active');

  const link = document.querySelector(`[data-section="${sectionId}"]`);
  if (link) link.classList.add('active');

  // Initialize graph when switching to simulator
  if (sectionId === 'simulator' && !network) {
    initNetwork();
  }
}

// Nav link click handlers
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    navigateTo(link.dataset.section);
  });
});

// Speed slider label
document.getElementById('anim-speed').addEventListener('input', function() {
  document.getElementById('speed-label').textContent = this.value + 'ms';
});

// ─────────────────────────────────────────────
//  VIS.JS NETWORK INITIALIZATION
// ─────────────────────────────────────────────
function initNetwork() {
  const container = document.getElementById('network-graph');

  visNodes = new vis.DataSet();
  visEdges = new vis.DataSet();

  const options = getVisOptions();
  network = new vis.Network(container, { nodes: visNodes, edges: visEdges }, options);

  // Click to select source node
  network.on('click', params => {
    if (params.nodes.length > 0) {
      const nodeId = params.nodes[0];
      document.getElementById('attack-source').value = nodeId;
    }
  });
}

function getVisOptions(mode = 'default') {
  return {
    nodes: {
      shape: 'dot',
      size: 18,
      font: {
        color: '#e2e8f0',
        size: 12,
        face: 'Share Tech Mono'
      },
      borderWidth: 2,
      color: {
        background: '#0d1224',
        border: '#00f5ff',
        highlight: { background: '#00f5ff', border: '#ffffff' }
      },
      shadow: { enabled: true, color: 'rgba(0,245,255,0.3)', size: 10 }
    },
    edges: {
      width: 1.5,
      color: { color: 'rgba(0,245,255,0.25)', highlight: '#00f5ff' },
      font: { color: '#64748b', size: 10, face: 'Share Tech Mono', background: '#0a0e1a' },
      smooth: { type: 'curvedCW', roundness: 0.1 },
      arrows: { to: { enabled: true, scaleFactor: 0.5 } }
    },
    physics: {
      enabled: true,
      solver: 'barnesHut',
      barnesHut: { gravitationalConstant: -3000, springLength: 120, springConstant: 0.04 }
    },
    interaction: { hover: true, tooltipDelay: 100 },
    background: { color: 'transparent' }
  };
}

function initMiniNetwork() {
  const container = document.getElementById('mini-network');
  if (!container) return;

  const mnNodes = new vis.DataSet([
    { id: 0, label: 'FW' }, { id: 1, label: 'WEB' }, { id: 2, label: 'DB' },
    { id: 3, label: 'AUTH' }, { id: 4, label: 'PC' }
  ]);
  const mnEdges = new vis.DataSet([
    { from: 0, to: 1, label: '2' }, { from: 0, to: 3, label: '5' },
    { from: 1, to: 2, label: '3' }, { from: 3, to: 4, label: '1' }, { from: 2, to: 4, label: '6' }
  ]);

  const opts = getVisOptions();
  opts.physics.barnesHut.springLength = 80;
  opts.nodes.size = 12;
  opts.interaction = { zoomView: false, dragView: false, dragNodes: false };

  miniNetwork = new vis.Network(container, { nodes: mnNodes, edges: mnEdges }, opts);

  // Animate mini network
  let step = 0;
  const order = [0, 1, 3, 2, 4];
  setInterval(() => {
    if (step < order.length) {
      const id = order[step];
      mnNodes.update({ id, color: { background: step === 0 ? '#ff6b00' : '#ff2244', border: '#ff2244' }, shadow: { enabled: true, color: 'rgba(255,34,68,0.5)', size: 15 } });
      step++;
    } else {
      // Reset
      step = 0;
      order.forEach(id => mnNodes.update({ id, color: { background: '#0d1224', border: '#00f5ff' }, shadow: { enabled: true, color: 'rgba(0,245,255,0.3)', size: 10 } }));
    }
  }, 900);
}

// Initialize mini network on load
window.addEventListener('load', () => {
  initMiniNetwork();
});

// ─────────────────────────────────────────────
//  NODE MANAGEMENT
// ─────────────────────────────────────────────
function addNode() {
  const labelInput = document.getElementById('node-label');
  const label = labelInput.value.trim() || `Node_${nodeIdCounter}`;

  const node = { id: nodeIdCounter, label };
  nodes.push(node);

  if (visNodes) {
    visNodes.add({ id: nodeIdCounter, label: `${nodeIdCounter}: ${label}`, title: label });
  }

  nodeIdCounter++;
  labelInput.value = '';

  updateNodeDropdowns();
  renderNodeList();
  showToast(`✓ Node "${label}" added`);
}

function removeNode(id) {
  nodes = nodes.filter(n => n.id !== id);
  edges = edges.filter(e => e.from !== id && e.to !== id);

  if (visNodes) {
    visNodes.remove(id);
    // Remove connected edges from vis
    const toRemove = visEdges ? visEdges.get().filter(e => e.from === id || e.to === id).map(e => e.id) : [];
    if (toRemove.length) visEdges.remove(toRemove);
  }

  updateNodeDropdowns();
  renderNodeList();
  renderEdgeList();
}

function renderNodeList() {
  const container = document.getElementById('node-list');
  container.innerHTML = nodes.map(n => `
    <div class="node-tag">
      <span class="node-tag-id">[${n.id}]</span>
      ${n.label}
      <span class="tag-remove" onclick="removeNode(${n.id})">×</span>
    </div>
  `).join('');
}

function updateNodeDropdowns() {
  const selects = ['edge-from', 'edge-to', 'attack-source'];
  selects.forEach(id => {
    const sel = document.getElementById(id);
    const current = sel.value;
    sel.innerHTML = `<option value="">-- select --</option>` +
      nodes.map(n => `<option value="${n.id}" ${current == n.id ? 'selected' : ''}>${n.id}: ${n.label}</option>`).join('');
  });
}

// ─────────────────────────────────────────────
//  EDGE MANAGEMENT
// ─────────────────────────────────────────────
function addEdge() {
  const from = parseInt(document.getElementById('edge-from').value);
  const to = parseInt(document.getElementById('edge-to').value);
  const weight = parseFloat(document.getElementById('edge-weight').value) || 1;

  if (isNaN(from) || isNaN(to)) { showToast('Select both nodes first', 'error'); return; }
  if (from === to) { showToast('Cannot connect node to itself', 'error'); return; }

  const edge = { id: edgeIdCounter, from, to, weight };
  edges.push(edge);

  if (visEdges) {
    visEdges.add({ id: edgeIdCounter, from, to, label: `${weight}`, title: `Weight: ${weight}` });
  }

  edgeIdCounter++;
  renderEdgeList();
  showToast(`✓ Edge ${from} → ${to} (w=${weight}) added`);
}

function removeEdge(id) {
  edges = edges.filter(e => e.id !== id);
  if (visEdges) visEdges.remove(id);
  renderEdgeList();
}

function renderEdgeList() {
  const container = document.getElementById('edge-list');
  if (edges.length === 0) { container.innerHTML = ''; return; }
  container.innerHTML = edges.map(e => {
    const fromNode = nodes.find(n => n.id === e.from);
    const toNode = nodes.find(n => n.id === e.to);
    return `
      <div class="edge-item">
        <span>${fromNode?.label || e.from} → ${toNode?.label || e.to}</span>
        <div style="display:flex;align-items:center;gap:0.5rem;">
          <span class="edge-weight-badge">w:${e.weight}</span>
          <span class="tag-remove" onclick="removeEdge(${e.id})">×</span>
        </div>
      </div>
    `;
  }).join('');
}

// ─────────────────────────────────────────────
//  RUN SIMULATION
// ─────────────────────────────────────────────
async function runSimulation() {
  if (nodes.length === 0) { showToast('Add nodes first!', 'error'); return; }

  const algorithm = document.querySelector('input[name="algo"]:checked').value;
  const sourceVal = document.getElementById('attack-source').value;
  const source = sourceVal !== '' ? parseInt(sourceVal) : 0;

  const payload = {
    algorithm,
    nodes: nodes.map(n => ({ id: n.id, label: n.label })),
    edges: edges.map(e => ({ from: e.from, to: e.to, weight: e.weight })),
    source
  };

  document.getElementById('graph-status-text').textContent = '⟳ Running ' + algorithm.toUpperCase() + '...';

  try {
    const resp = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!resp.ok) throw new Error('API error');
    const result = await resp.json();
    lastResult = result;

    if (result.error) { showToast(result.error, 'error'); return; }

    animateResult(result, source);
    displayResults(result);
    showToast(`✓ ${algorithm.toUpperCase()} complete`);

  } catch (err) {
    showToast('Server error: ' + err.message, 'error');
    document.getElementById('graph-status-text').textContent = 'Error running simulation';
  }
}

// ─────────────────────────────────────────────
//  ANIMATION
// ─────────────────────────────────────────────
function resetNodeColors() {
  if (!visNodes) return;
  nodes.forEach(n => {
    visNodes.update({
      id: n.id,
      color: { background: '#0d1224', border: '#00f5ff' },
      shadow: { enabled: true, color: 'rgba(0,245,255,0.3)', size: 10 }
    });
  });
}

function markNodeInfected(nodeId, isSource = false) {
  if (!visNodes) return;
  visNodes.update({
    id: nodeId,
    color: {
      background: isSource ? '#7a2800' : '#3d0010',
      border: isSource ? '#ff6b00' : '#ff2244',
      highlight: { background: '#ff2244', border: '#ffffff' }
    },
    shadow: { enabled: true, color: isSource ? 'rgba(255,107,0,0.6)' : 'rgba(255,34,68,0.6)', size: 20 }
  });
}

function markNodeVulnerable(nodeId) {
  if (!visNodes) return;
  visNodes.update({
    id: nodeId,
    color: { background: '#2a0060', border: '#bf00ff' },
    shadow: { enabled: true, color: 'rgba(191,0,255,0.6)', size: 20 }
  });
}

async function animateResult(result, source) {
  const speed = parseInt(document.getElementById('anim-speed').value);
  const timelineEl = document.getElementById('timeline-steps');
  timelineEl.innerHTML = '';

  resetNodeColors();
  await sleep(300);

  const algo = result.algorithm;

  if (algo === 'BFS' || algo === 'DFS') {
    const order = result.order;
    markNodeInfected(order[0], true); // source is orange
    addTimelineStep(1, order[0], result.node_labels, timelineEl, algo);

    for (let i = 1; i < order.length; i++) {
      await sleep(speed);
      markNodeInfected(order[i]);
      addTimelineStep(i + 1, order[i], result.node_labels, timelineEl, algo);
      document.getElementById('infection-counter').textContent = `${i + 1}/${nodes.length} INFECTED`;
    }

    // Highlight tree edges
    if (result.tree_edges && visEdges) {
      result.tree_edges.forEach(te => {
        const found = visEdges.get().find(e => (e.from === te.from && e.to === te.to) || (e.from === te.to && e.to === te.from));
        if (found) {
          visEdges.update({ id: found.id, color: { color: '#ff2244' }, width: 3 });
        }
      });
    }

    document.getElementById('graph-status-text').textContent = `${algo} complete — ${order.length} nodes infected`;

  } else if (algo === 'Floyd-Warshall') {
    // Color by vulnerability score
    const scores = result.vulnerability_scores;
    const maxScore = Math.max(...scores.filter(s => s !== null));
    for (let i = 0; i < scores.length; i++) {
      await sleep(speed / 2);
      if (scores[i] !== null) {
        const intensity = scores[i] / maxScore;
        const r = Math.round(intensity * 255);
        const g = Math.round((1 - intensity) * 100);
        visNodes.update({
          id: i,
          color: { background: `rgb(${r},${g},50)`, border: i === result.most_vulnerable_node ? '#bf00ff' : `rgb(${r},${g},50)` },
          shadow: { enabled: true, color: `rgba(${r},${g},50,0.5)`, size: 15 }
        });
      }
      addTimelineStep(i + 1, i, result.node_labels, timelineEl, 'FW', `vuln: ${scores[i]}`);
    }
    markNodeVulnerable(result.most_vulnerable_node);
    document.getElementById('graph-status-text').textContent = `Floyd-Warshall: Most vulnerable → Node ${result.most_vulnerable_node}`;

  } else if (algo === 'Bellman-Ford') {
    // Animate by distance
    const dists = result.distances;
    const paths = result.paths;
    markNodeInfected(source, true);

    for (let i = 0; i < dists.length; i++) {
      if (i === source || dists[i] === null) continue;
      await sleep(speed);
      markNodeInfected(i);
      addTimelineStep(i + 1, i, result.node_labels, timelineEl, 'BF', `dist: ${dists[i]}`);
    }

    // Highlight paths
    Object.entries(paths).forEach(([target, path]) => {
      for (let k = 0; k < path.length - 1; k++) {
        const found = visEdges ? visEdges.get().find(e =>
          (e.from === path[k] && e.to === path[k+1]) || (e.from === path[k+1] && e.to === path[k])
        ) : null;
        if (found) visEdges.update({ id: found.id, color: { color: '#ff6b00' }, width: 2.5 });
      }
    });

    document.getElementById('graph-status-text').textContent =
      result.negative_cycle_detected
        ? `⚠ Negative cycle detected! (exploit loop)`
        : `Bellman-Ford complete — ${Object.keys(paths).length} paths found`;
  }
}

function addTimelineStep(num, nodeId, labels, container, algo, extra = '') {
  const label = labels ? labels[nodeId] : `Node ${nodeId}`;
  const el = document.createElement('div');
  el.className = 'timeline-step';
  el.innerHTML = `
    <span class="timeline-step-num">T+${num}</span>
    <span>→</span>
    <span class="timeline-step-node">${label}</span>
    <span style="color:var(--text-dim);font-size:0.6rem;margin-left:auto;">${algo} ${extra}</span>
  `;
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─────────────────────────────────────────────
//  DISPLAY RESULTS
// ─────────────────────────────────────────────
function displayResults(result) {
  const labels = result.node_labels || [];

  // Most vulnerable node
  const mvNode = result.most_vulnerable_node ?? result.most_at_risk ?? null;
  document.getElementById('rv-value').textContent =
    mvNode !== null ? `${labels[mvNode] || mvNode}` : '—';

  // Nodes reached
  const reached = result.order
    ? result.order.length
    : result.distances
      ? result.distances.filter(d => d !== null).length
      : result.vulnerability_scores
        ? result.vulnerability_scores.filter(s => s !== null).length
        : 0;
  document.getElementById('rr-value').textContent = `${reached} / ${result.num_nodes}`;

  // Time
  const speed = parseInt(document.getElementById('anim-speed').value);
  document.getElementById('rt-value').textContent = `~${(reached * speed / 1000).toFixed(1)}s`;

  // Paths table
  buildPathsTable(result, labels);

  // Risk chart
  buildRiskChart(result, labels);
}

function buildPathsTable(result, labels) {
  const container = document.getElementById('paths-table');

  if (result.algorithm === 'BFS' || result.algorithm === 'DFS') {
    const order = result.order;
    container.innerHTML = `
      <table>
        <thead><tr><th>Step</th><th>Node</th><th>Via (Tree)</th></tr></thead>
        <tbody>
          ${order.map((nid, i) => {
            const parent = result.tree_edges?.find(e => e.to === nid);
            return `<tr>
              <td>${i + 1}</td>
              <td class="path-chain">${labels[nid] || nid}</td>
              <td>${parent ? labels[parent.from] || parent.from : 'SOURCE'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;

  } else if (result.algorithm === 'Floyd-Warshall') {
    const dist = result.dist_matrix;
    const n = dist.length;
    let rows = '';
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i !== j && dist[i][j] !== null) {
          rows += `<tr>
            <td>${labels[i] || i}</td>
            <td class="path-chain">${labels[j] || j}</td>
            <td>${dist[i][j]}</td>
          </tr>`;
        }
      }
    }
    container.innerHTML = `<table><thead><tr><th>From</th><th>To</th><th>Distance</th></tr></thead><tbody>${rows}</tbody></table>`;

  } else if (result.algorithm === 'Bellman-Ford') {
    const paths = result.paths;
    let rows = '';
    Object.entries(paths).forEach(([target, path]) => {
      const chain = path.map(id => labels[id] || id).join(' → ');
      rows += `<tr>
        <td>${labels[target] || target}</td>
        <td class="path-chain">${chain}</td>
        <td>${result.distances[target]}</td>
      </tr>`;
    });
    container.innerHTML = `<table><thead><tr><th>Node</th><th>Path</th><th>Cost</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
}

function buildRiskChart(result, labels) {
  const ctx = document.getElementById('risk-chart').getContext('2d');

  let scores, chartLabels;

  if (result.risk_scores) {
    scores = result.risk_scores;
  } else if (result.vulnerability_scores) {
    scores = result.vulnerability_scores.map(s => s === null ? 0 : 100 - Math.min(s * 10, 100));
  } else if (result.order) {
    scores = Array(result.num_nodes).fill(0);
    result.order.forEach((id, i) => { scores[id] = 100 - (i / result.order.length * 90); });
  } else {
    scores = Array(result.num_nodes).fill(50);
  }

  chartLabels = labels.length ? labels : scores.map((_, i) => `N${i}`);

  if (riskChart) riskChart.destroy();

  riskChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: chartLabels,
      datasets: [{
        label: 'Risk Score',
        data: scores,
        backgroundColor: scores.map(s =>
          s > 70 ? 'rgba(255,34,68,0.7)' :
          s > 40 ? 'rgba(255,107,0,0.7)' :
                   'rgba(0,245,255,0.5)'
        ),
        borderColor: scores.map(s =>
          s > 70 ? '#ff2244' : s > 40 ? '#ff6b00' : '#00f5ff'
        ),
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          ticks: { color: '#64748b', font: { family: 'Share Tech Mono', size: 9 } },
          grid: { color: 'rgba(0,245,255,0.05)' }
        },
        y: {
          min: 0, max: 100,
          ticks: { color: '#64748b', font: { family: 'Share Tech Mono', size: 9 } },
          grid: { color: 'rgba(0,245,255,0.05)' }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
//  AUTO DEMO MODE
// ─────────────────────────────────────────────
async function runAutoDemo() {
  navigateTo('simulator');
  await sleep(200);

  if (!network) initNetwork();

  showToast('⟳ Loading demo scenario...');

  try {
    const resp = await fetch('/api/demo');
    const demo = await resp.json();

    // Reset current state
    resetAll(true);
    await sleep(300);

    // Load demo nodes
    for (const n of demo.nodes) {
      nodes.push(n);
      visNodes.add({ id: n.id, label: `${n.id}: ${n.label}`, title: n.label });
      nodeIdCounter = Math.max(nodeIdCounter, n.id + 1);
    }

    // Load demo edges
    for (const e of demo.edges) {
      const edge = { id: edgeIdCounter, ...e };
      edges.push(edge);
      visEdges.add({ id: edgeIdCounter, from: e.from, to: e.to, label: `${e.weight}`, title: `Weight: ${e.weight}` });
      edgeIdCounter++;
    }

    updateNodeDropdowns();
    renderNodeList();
    renderEdgeList();
    document.getElementById('attack-source').value = demo.source;

    showToast('✓ Demo loaded — running BFS simulation...');
    await sleep(800);

    // Run BFS by default
    document.querySelector('input[name="algo"][value="bfs"]').checked = true;
    await runSimulation();

  } catch (err) {
    showToast('Could not load demo: ' + err.message, 'error');
  }
}

// ─────────────────────────────────────────────
//  RESET
// ─────────────────────────────────────────────
function resetAll(silent = false) {
  nodes = [];
  edges = [];
  nodeIdCounter = 0;
  edgeIdCounter = 0;

  if (visNodes) visNodes.clear();
  if (visEdges) visEdges.clear();

  renderNodeList();
  renderEdgeList();
  updateNodeDropdowns();

  document.getElementById('timeline-steps').innerHTML = '';
  document.getElementById('graph-status-text').textContent = 'Add nodes and edges to begin';
  document.getElementById('infection-counter').textContent = '0/0 INFECTED';
  document.getElementById('rv-value').textContent = '—';
  document.getElementById('rt-value').textContent = '—';
  document.getElementById('rr-value').textContent = '—';
  document.getElementById('paths-table').innerHTML = '<div class="paths-empty">Run simulation to see paths</div>';

  if (riskChart) { riskChart.destroy(); riskChart = null; }
  if (!silent) showToast('✓ Reset complete');
}

// ─────────────────────────────────────────────
//  DOWNLOAD REPORT
// ─────────────────────────────────────────────
function downloadReport() {
  if (!lastResult) { showToast('Run a simulation first', 'error'); return; }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const labels = lastResult.node_labels || [];

  // Header
  doc.setFillColor(1, 4, 9);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setTextColor(0, 245, 255);
  doc.setFontSize(20);
  doc.setFont('courier', 'bold');
  doc.text('CYBERTRACE', 20, 25);
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('CYBER ATTACK PROPAGATION ANALYZER — SIMULATION REPORT', 20, 32);

  doc.setDrawColor(0, 245, 255);
  doc.line(20, 36, 190, 36);

  // Meta info
  let y = 48;
  doc.setTextColor(0, 245, 255);
  doc.setFontSize(8);
  doc.setFont('courier', 'normal');
  doc.text(`DATE: ${new Date().toLocaleString()}`, 20, y);
  doc.text(`ALGORITHM: ${lastResult.algorithm}`, 20, y + 7);
  doc.text(`NODES: ${lastResult.num_nodes}`, 20, y + 14);

  y += 28;
  doc.setDrawColor(30, 40, 60);
  doc.line(20, y, 190, y);
  y += 10;

  // Results
  doc.setTextColor(0, 245, 255);
  doc.setFontSize(10);
  doc.text('// RESULTS', 20, y);
  y += 8;
  doc.setTextColor(200, 210, 225);
  doc.setFontSize(8);

  const rv = document.getElementById('rv-value').textContent;
  const rt = document.getElementById('rt-value').textContent;
  const rr = document.getElementById('rr-value').textContent;
  doc.text(`Most Vulnerable Node:  ${rv}`, 20, y); y += 7;
  doc.text(`Infection Time:        ${rt}`, 20, y); y += 7;
  doc.text(`Nodes Reached:         ${rr}`, 20, y); y += 12;

  // Infection order / paths
  doc.setTextColor(0, 245, 255);
  doc.setFontSize(10);
  doc.text('// PROPAGATION DATA', 20, y);
  y += 8;
  doc.setTextColor(150, 200, 150);
  doc.setFontSize(7);

  if (lastResult.order) {
    const order = lastResult.order.map((id, i) => `${i+1}. ${labels[id] || id}`).join('\n');
    const lines = doc.splitTextToSize(order, 160);
    doc.text(lines, 20, y);
    y += lines.length * 5 + 8;
  } else if (lastResult.paths) {
    Object.entries(lastResult.paths).forEach(([target, path]) => {
      const chain = path.map(id => labels[id] || id).join(' → ');
      const line = `${labels[target] || target}: ${chain} (cost: ${lastResult.distances[target]})`;
      const lines = doc.splitTextToSize(line, 160);
      doc.text(lines, 20, y);
      y += lines.length * 5 + 3;
    });
  }

  // Graph data
  y += 5;
  doc.setDrawColor(30, 40, 60);
  doc.line(20, y, 190, y);
  y += 8;
  doc.setTextColor(0, 245, 255);
  doc.setFontSize(10);
  doc.text('// NETWORK TOPOLOGY', 20, y);
  y += 8;
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(7);
  doc.text(`Nodes: ${nodes.map(n => `[${n.id}] ${n.label}`).join(', ')}`, 20, y); y += 7;
  doc.text(`Edges: ${edges.map(e => `${e.from}→${e.to} (w:${e.weight})`).join(', ')}`, 20, y);

  // Footer
  doc.setTextColor(30, 40, 60);
  doc.setFontSize(7);
  doc.text('Generated by CyberTrace — Design and Analysis of Algorithms Project', 20, 285);

  doc.save(`cybertrace-report-${Date.now()}.pdf`);
  showToast('✓ Report downloaded');
}

// ─────────────────────────────────────────────
//  TOAST NOTIFICATION
// ─────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast${type === 'error' ? ' error' : ''} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}
