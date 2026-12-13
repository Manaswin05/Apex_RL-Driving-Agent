import json
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)
STATE_FILE = DATA_DIR / "training_state.json"
DIST_DIR = BASE_DIR / "dist"

app = Flask(__name__, static_folder=None)
CORS(app)


def default_state():
    return {
        "episodes": [],
        "checkpoints": {},
        "latest_agent": None,
        "config": {
            "heroSlot": 4,
            "rivalDifficulty": "pro",
            "numGhostLearners": 4,
        },
    }


def load_state():
    if not STATE_FILE.exists():
        return default_state()
    try:
        with STATE_FILE.open("r", encoding="utf-8") as f:
            data = json.load(f)
            base = default_state()
            base.update(data)
            return base
    except Exception:
        return default_state()


def save_state(state):
    tmp = STATE_FILE.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        json.dump(state, f)
    tmp.replace(STATE_FILE)


@app.route("/assets/<path:filename>")
def serve_assets(filename):
    return send_from_directory(BASE_DIR / "assets", filename)


@app.route("/api/state", methods=["GET"])
def api_get_state():
    state = load_state()
    include_weights = request.args.get("weights", "1") == "1"
    if not include_weights:
        return jsonify({
            "episodes": state.get("episodes", []),
            "checkpointKeys": list(state.get("checkpoints", {}).keys()),
            "hasLatestAgent": state.get("latest_agent") is not None,
            "config": state.get("config", {}),
        })
    return jsonify(state)


@app.route("/api/episode", methods=["POST"])
def api_post_episode():
    payload = request.get_json(silent=True) or {}
    state = load_state()

    episodes_in = payload.get("episodes")
    if isinstance(episodes_in, list):
        state["episodes"].extend(episodes_in)
    elif "episode" in payload and isinstance(payload["episode"], dict):
        state["episodes"].append(payload["episode"])

    if len(state["episodes"]) > 2000:
        state["episodes"] = state["episodes"][-2000:]

    if payload.get("latest_agent") is not None:
        state["latest_agent"] = payload["latest_agent"]

    checkpoints_in = payload.get("checkpoints")
    if isinstance(checkpoints_in, dict):
        for k, v in checkpoints_in.items():
            if v is not None:
                state["checkpoints"][k] = v

    if isinstance(payload.get("config"), dict):
        state["config"].update(payload["config"])

    save_state(state)
    return jsonify({"ok": True, "episodeCount": len(state["episodes"])})


@app.route("/api/reset", methods=["POST"])
def api_reset():
    payload = request.get_json(silent=True) or {}
    state = default_state()
    if isinstance(payload.get("config"), dict):
        state["config"].update(payload["config"])
    save_state(state)
    return jsonify({"ok": True})


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_spa(path):
    if DIST_DIR.exists():
        candidate = DIST_DIR / path
        if path and candidate.is_file():
            return send_from_directory(DIST_DIR, path)
        index_file = DIST_DIR / "index.html"
        if index_file.exists():
            return send_from_directory(DIST_DIR, "index.html")
    return jsonify({
        "service": "APEX-RL Flask Backend",
        "frontend_dev": "http://localhost:5173",
        "endpoints": ["/api/state", "/api/episode", "/api/reset", "/assets/low_poly_race_track.glb"],
    })


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, threaded=True)
