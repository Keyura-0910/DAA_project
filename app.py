"""
Cyber Attack Propagation Analyzer - Flask Backend
=================================================
Implements BFS/DFS, Floyd-Warshall, and Bellman-Ford algorithms
for simulating cyber attack propagation across a network graph.
"""

from flask import Flask, render_template, request, jsonify
from collections import deque
import json
import math

app = Flask(__name__)

# ─────────────────────────────────────────────
#  GRAPH ALGORITHMS
# ─────────────────────────────────────────────

def bfs_propagation(graph, source, num_nodes):
    """
    Breadth-First Search: Simulates attack spread layer by layer.
    Returns the order nodes are infected and the BFS tree edges.
    Time Complexity: O(V + E)
    """
    visited = [False] * num_nodes
    order = []          # Infection order
    steps = []          # Step-by-step animation frames
    parent = [-1] * num_nodes

    queue = deque([source])
    visited[source] = True

    while queue:
        node = queue.popleft()
        order.append(node)
        frame = {"infected": node, "queue": list(queue), "visited": [i for i, v in enumerate(visited) if v]}
        steps.append(frame)

        for neighbor, weight in graph.get(node, []):
            if not visited[neighbor]:
                visited[neighbor] = True
                parent[neighbor] = node
                queue.append(neighbor)

    # Build path edges from parent array
    edges = []
    for i in range(num_nodes):
        if parent[i] != -1:
            edges.append({"from": parent[i], "to": i})

    return {
        "algorithm": "BFS",
        "order": order,
        "steps": steps,
        "tree_edges": edges,
        "all_reached": all(visited)
    }


def dfs_propagation(graph, source, num_nodes):
    """
    Depth-First Search: Simulates attack spreading deep into one branch.
    Time Complexity: O(V + E)
    """
    visited = [False] * num_nodes
    order = []
    steps = []
    parent = [-1] * num_nodes

    def dfs(node):
        visited[node] = True
        order.append(node)
        steps.append({
            "infected": node,
            "stack": [],
            "visited": [i for i, v in enumerate(visited) if v]
        })
        for neighbor, weight in graph.get(node, []):
            if not visited[neighbor]:
                parent[neighbor] = node
                dfs(neighbor)

    dfs(source)

    edges = []
    for i in range(num_nodes):
        if parent[i] != -1:
            edges.append({"from": parent[i], "to": i})

    return {
        "algorithm": "DFS",
        "order": order,
        "steps": steps,
        "tree_edges": edges,
        "all_reached": all(visited)
    }


def floyd_warshall(adj_matrix, num_nodes):
    """
    Floyd-Warshall: Computes ALL-PAIRS shortest paths.
    Used to find the shortest attack path between every pair of nodes.
    Time Complexity: O(V^3)
    """
    INF = float('inf')
    dist = [row[:] for row in adj_matrix]  # Deep copy

    # Initialize: 0 on diagonal, inf where no direct edge
    for i in range(num_nodes):
        for j in range(num_nodes):
            if i == j:
                dist[i][j] = 0
            elif dist[i][j] == 0 and i != j:
                dist[i][j] = INF

    # Track next-hop for path reconstruction
    nxt = [[j if adj_matrix[i][j] != 0 and i != j else -1 for j in range(num_nodes)] for i in range(num_nodes)]
    for i in range(num_nodes):
        nxt[i][i] = i

    # Core DP: try routing through each intermediate node k
    for k in range(num_nodes):
        for i in range(num_nodes):
            for j in range(num_nodes):
                if dist[i][k] != INF and dist[k][j] != INF:
                    if dist[i][k] + dist[k][j] < dist[i][j]:
                        dist[i][j] = dist[i][k] + dist[k][j]
                        nxt[i][j] = nxt[i][k]

    # Compute vulnerability score: average shortest path FROM each node
    vulnerability = []
    for i in range(num_nodes):
        reachable = [dist[i][j] for j in range(num_nodes) if dist[i][j] != INF and i != j]
        avg = sum(reachable) / len(reachable) if reachable else INF
        vulnerability.append(round(avg, 2))

    # Most vulnerable = node with smallest average distance (can reach others fastest)
    most_vulnerable = vulnerability.index(min(v for v in vulnerability if v != INF)) if any(v != INF for v in vulnerability) else 0

    # Serialize: replace INF with null for JSON
    dist_json = [[None if x == INF else round(x, 2) for x in row] for row in dist]

    return {
        "algorithm": "Floyd-Warshall",
        "dist_matrix": dist_json,
        "vulnerability_scores": vulnerability,
        "most_vulnerable_node": most_vulnerable,
        "next_matrix": nxt
    }


def bellman_ford(graph_edges, source, num_nodes):
    """
    Bellman-Ford: Finds shortest paths with support for negative weights.
    Models scenarios where compromising a node REDUCES risk elsewhere (negative edges).
    Time Complexity: O(V * E)
    """
    INF = float('inf')
    dist = [INF] * num_nodes
    dist[source] = 0
    parent = [-1] * num_nodes
    steps = []

    # Relax all edges V-1 times
    for iteration in range(num_nodes - 1):
        updated = False
        for u, v, w in graph_edges:
            if dist[u] != INF and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                parent[v] = u
                updated = True
        steps.append({
            "iteration": iteration + 1,
            "distances": [None if d == INF else round(d, 2) for d in dist]
        })
        if not updated:
            break  # Early termination optimization

    # Detect negative-weight cycles (critical for security!)
    negative_cycle = False
    for u, v, w in graph_edges:
        if dist[u] != INF and dist[u] + w < dist[v]:
            negative_cycle = True
            break

    # Reconstruct paths
    paths = {}
    for target in range(num_nodes):
        if dist[target] != INF:
            path = []
            cur = target
            while cur != -1:
                path.append(cur)
                cur = parent[cur]
            path.reverse()
            paths[target] = path

    # Risk scores: normalize distances
    max_dist = max(d for d in dist if d != INF) if any(d != INF for d in dist) else 1
    risk_scores = []
    for d in dist:
        if d == INF:
            risk_scores.append(0)
        else:
            risk_scores.append(round((1 - d / (max_dist + 1)) * 100, 1))

    return {
        "algorithm": "Bellman-Ford",
        "distances": [None if d == INF else round(d, 2) for d in dist],
        "paths": {str(k): v for k, v in paths.items()},
        "steps": steps,
        "negative_cycle_detected": negative_cycle,
        "risk_scores": risk_scores,
        "most_at_risk": risk_scores.index(max(risk_scores))
    }


# ─────────────────────────────────────────────
#  FLASK ROUTES
# ─────────────────────────────────────────────

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/run', methods=['POST'])
def run_algorithm():
    """
    Main API endpoint: receives graph data + algorithm choice,
    runs the selected algorithm, and returns results.
    """
    data = request.json
    algorithm = data.get('algorithm', 'bfs')
    nodes = data.get('nodes', [])      # List of node objects: {id, label}
    edges = data.get('edges', [])      # List of edge objects: {from, to, weight}
    source = data.get('source', 0)
    num_nodes = len(nodes)

    if num_nodes == 0:
        return jsonify({"error": "No nodes provided"}), 400

    # Build adjacency list for BFS/DFS
    graph = {i: [] for i in range(num_nodes)}
    graph_edges = []  # (u, v, w) triples for Bellman-Ford

    # Build adjacency matrix for Floyd-Warshall
    adj_matrix = [[0] * num_nodes for _ in range(num_nodes)]

    for edge in edges:
        u = edge['from']
        v = edge['to']
        w = edge.get('weight', 1)
        if 0 <= u < num_nodes and 0 <= v < num_nodes:
            graph[u].append((v, w))
            graph[v].append((u, w))  # Undirected
            graph_edges.append((u, v, w))
            graph_edges.append((v, u, w))
            adj_matrix[u][v] = w
            adj_matrix[v][u] = w

    # Run selected algorithm
    if algorithm == 'bfs':
        result = bfs_propagation(graph, source, num_nodes)
    elif algorithm == 'dfs':
        result = dfs_propagation(graph, source, num_nodes)
    elif algorithm == 'floyd':
        result = floyd_warshall(adj_matrix, num_nodes)
        result['source'] = source
    elif algorithm == 'bellman':
        result = bellman_ford(graph_edges, source, num_nodes)
    else:
        return jsonify({"error": "Unknown algorithm"}), 400

    result['num_nodes'] = num_nodes
    result['node_labels'] = [n.get('label', f'N{n["id"]}') for n in nodes]
    return jsonify(result)


@app.route('/api/demo', methods=['GET'])
def demo_graph():
    """Returns a pre-built demo graph for the Auto Demo Mode."""
    return jsonify({
        "nodes": [
            {"id": 0, "label": "Firewall"},
            {"id": 1, "label": "Web Server"},
            {"id": 2, "label": "DB Server"},
            {"id": 3, "label": "Auth Server"},
            {"id": 4, "label": "Admin PC"},
            {"id": 5, "label": "Dev PC"},
            {"id": 6, "label": "Backup"},
            {"id": 7, "label": "Cloud API"}
        ],
        "edges": [
            {"from": 0, "to": 1, "weight": 2},
            {"from": 0, "to": 3, "weight": 5},
            {"from": 1, "to": 2, "weight": 3},
            {"from": 1, "to": 4, "weight": 7},
            {"from": 2, "to": 6, "weight": 4},
            {"from": 3, "to": 4, "weight": 1},
            {"from": 3, "to": 5, "weight": 6},
            {"from": 4, "to": 7, "weight": 2},
            {"from": 5, "to": 7, "weight": 3},
            {"from": 6, "to": 7, "weight": 8}
        ],
        "source": 0
    })


if __name__ == '__main__':
    app.run(debug=True, port=5000)
