import json
from pathlib import Path

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

DATA_FILE = Path(__file__).parent / "static" / "data" / "countries.json"
with DATA_FILE.open(encoding="utf-8") as f:
    COUNTRIES = json.load(f)

BY_CODE = {c["code"]: c for c in COUNTRIES}
REGIONS = sorted({c["region"] for c in COUNTRIES})


def filter_pool(regions):
    if not regions or "All" in regions:
        return COUNTRIES
    return [c for c in COUNTRIES if c["region"] in regions]


@app.route("/")
def index():
    return render_template("index.html", regions=REGIONS)


@app.route("/game")
def game():
    selected = request.args.getlist("regions") or ["All"]
    try:
        rounds = max(1, min(int(request.args.get("rounds", 10)), 250))
    except ValueError:
        rounds = 10
    pool_size = len(filter_pool(selected))
    rounds = min(rounds, pool_size) if pool_size else rounds
    return render_template(
        "game.html", regions=selected, rounds=rounds, pool_size=pool_size
    )


@app.route("/api/countries")
def api_countries():
    selected = request.args.getlist("regions") or ["All"]
    return jsonify(filter_pool(selected))


@app.route("/api/guess", methods=["POST"])
def api_guess():
    data = request.get_json(silent=True) or {}
    code = (data.get("code") or "").lower()
    guess = (data.get("guess") or "").strip().lower()
    country = BY_CODE.get(code)
    if not country:
        return jsonify({"error": "unknown code"}), 400
    correct = guess == country["name"].lower()
    return jsonify({
        "correct": correct,
        "answer": country["name"],
    })


if __name__ == "__main__":
    app.run(debug=True)
