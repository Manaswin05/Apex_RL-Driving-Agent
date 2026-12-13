import json
import os
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)
STATE_FILE = DATA_DIR / "training_state.json"
DIST_DIR = BASE_DIR / "dist"
ASSETS_DIR = BASE_DIR / "assets"

app = Flask(__name__, static_folder=None)
CORS(app)


def default_state():
    return {
        "episodes": [],
        "checkpoints": {},
        "latest_agent": None,
        "config": {
            "trackId": "japan",
            "heroCarModel": "race_car_01",
            "botCarModel": "subaru_wrx_sti",
            "botOpacity": 0.30,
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
    # Serve 3D GLB assets from ./assets and built JS/CSS bundles from ./dist/assets
    if (ASSETS_DIR / filename).is_file():
        return send_from_directory(ASSETS_DIR, filename, max_age=86400)
    dist_assets = DIST_DIR / "assets"
    if (dist_assets / filename).is_file():
        return send_from_directory(dist_assets, filename, max_age=86400)
    return jsonify({"error": f"Asset '{filename}' not found"}), 404


@app.route("/api/health", methods=["GET"])
def api_health():
    return jsonify({
        "status": "ok",
        "distReady": (DIST_DIR / "index.html").is_file(),
        "tracks": ["japan", "stunt"],
    })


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
            return send_from_directory(DIST_DIR, "index.html", max_age=0)
    return jsonify({
        "service": "APEX-RL Flask Backend",
        "distDirExists": DIST_DIR.exists(),
        "frontend_dev": "http://127.0.0.1:5173",
        "endpoints": [
            "/api/health",
            "/api/state",
            "/api/episode",
            "/api/reset",
            "/assets/kartrider_wkc_r07_japan.glb",
            "/assets/race_car_01.glb",
            "/assets/subaru_wrx_sti.glb",
            "/assets/low_poly_race_track.glb",
        ],
    })


if __name__ == "__main__":
    env_port = os.environ.get("PORT")
    port = int(env_port) if env_port else 5000
    host = "0.0.0.0" if env_port else "127.0.0.1"
    app.run(host=host, port=port, debug=False, threaded=True)
