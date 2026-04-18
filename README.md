# 🛡️ CyberTrace — Cyber Attack Propagation Analyzer

**Design and Analysis of Algorithms — Mini Project**

Simulate how a cyber attack spreads across a network using BFS, DFS, Floyd-Warshall, and Bellman-Ford.

---

## 📁 Folder Structure

```
cyber-attack-analyzer/
├── app.py                  # Flask backend + algorithm implementations
├── requirements.txt        # Python dependencies
├── templates/
│   └── index.html          # Single-page frontend
└── static/
    ├── css/style.css       # Dark cyber theme
    └── js/main.js          # Graph UI + animations
```

## 🚀 Setup & Run

```bash
# 1. Install Python dependency
pip install flask

# 2. Run the server
python app.py

# 3. Open browser at
http://localhost:5000
```

## 🎮 Usage

1. **Auto Demo** — Click "AUTO DEMO MODE" for instant demo with 8 nodes
2. **Manual** — Add nodes → Add edges → Select source → Choose algorithm → Run
3. **Download** — Click "DOWNLOAD REPORT" after simulation for PDF

## 📊 Sample Input

Nodes: Firewall, Web Server, DB Server, Auth Server, Admin PC, Dev PC, Backup, Cloud API
Edges: 0→1(2), 0→3(5), 1→2(3), 1→4(7), 2→6(4), 3→4(1), 3→5(6), 4→7(2), 5→7(3), 6→7(8)
Source: Node 0 (Firewall)

## 🧠 Algorithms Implemented

| Algorithm | Time | Use |
|-----------|------|-----|
| BFS | O(V+E) | Network worm spread |
| DFS | O(V+E) | APT simulation |
| Floyd-Warshall | O(V³) | All-pairs vulnerability |
| Bellman-Ford | O(V×E) | Risk with negative weights |
