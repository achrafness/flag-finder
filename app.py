import json
import random
from pathlib import Path

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

DATA_FILE = Path(__file__).parent / "static" / "data" / "countries.json"
with DATA_FILE.open(encoding="utf-8") as f:
    COUNTRIES = json.load(f)

BY_CODE = {c["code"]: c for c in COUNTRIES}
REGIONS = sorted({c["region"] for c in COUNTRIES})


@app.route("/")
def index():
    return render_template("index.html", regions=REGIONS)


@app.route("/game")
def game():
    region = request.args.get("region", "All")
    return render_template("game.html", region=region)


@app.route("/api/countries")
def api_countries():
    region = request.args.get("region", "All")
    if region == "All":
        pool = COUNTRIES
    else:
        pool = [c for c in COUNTRIES if c["region"] == region]
    return jsonify(pool)


@app.route("/api/random")
def api_random():
    region = request.args.get("region", "All")
    if region == "All":
        pool = COUNTRIES
    else:
        pool = [c for c in COUNTRIES if c["region"] == region]
    if not pool:
        return jsonify({"error": "no countries in region"}), 404
    pick = random.choice(pool)
    return jsonify({"code": pick["code"]})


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
