export interface PythonSourceFile {
  path: string;
  phase: string;
  description: string;
  code: string;
}

export const PYTHON_PROJECT_FILES: PythonSourceFile[] = [
  {
    path: 'data/generate_data.py',
    phase: 'Phase 2: Traffic Dataset Generation',
    description: 'Generates balanced synthetic 4-road traffic samples and saves data/traffic_dataset.csv.',
    code: `import os
import numpy as np
import pandas as pd


def generate_traffic_dataset(num_samples: int = 1200, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    records = []
    road_capacity = 50.0

    for i in range(num_samples):
        regime = i % 3
        if regime == 0:
            vehicle_count = int(np.clip(2 + rng.uniform(0, 14) + rng.normal(0, 1.5), 0, 65))
            avg_wait_time = float(np.clip(3 + vehicle_count * 1.15 + rng.normal(0, 3.2), 1, 120))
        elif regime == 1:
            vehicle_count = int(np.clip(15 + rng.uniform(0, 19) + rng.normal(0, 2.2), 0, 65))
            avg_wait_time = float(np.clip(14 + vehicle_count * 1.45 + rng.normal(0, 5.0), 1, 120))
        else:
            vehicle_count = int(np.clip(32 + rng.uniform(0, 28) + rng.normal(0, 2.8), 0, 65))
            avg_wait_time = float(np.clip(28 + vehicle_count * 1.55 + rng.normal(0, 7.5), 1, 120))

        traffic_density = float(np.clip((vehicle_count / road_capacity) * 100 + rng.normal(0, 4.0), 0, 100))

        norm_v = np.clip(vehicle_count / 55.0, 0, 1)
        norm_w = np.clip(avg_wait_time / 95.0, 0, 1)
        norm_d = np.clip(traffic_density / 100.0, 0, 1)
        score = (0.40 * norm_v + 0.32 * norm_w + 0.28 * norm_d) * 100 + rng.normal(0, 2.0)

        if score < 34:
            label = "Low"
        elif score < 64:
            label = "Medium"
        else:
            label = "High"

        records.append({
            "vehicle_count": vehicle_count,
            "avg_wait_time": round(avg_wait_time, 2),
            "traffic_density": round(traffic_density, 2),
            "congestion_level": label,
        })

    df = pd.DataFrame(records).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return df


if __name__ == "__main__":
    os.makedirs("data", exist_ok=True)
    dataset = generate_traffic_dataset(1200, seed=42)
    output_path = os.path.join("data", "traffic_dataset.csv")
    dataset.to_csv(output_path, index=False)
    print(f"Generated {len(dataset)} rows -> {output_path}")
    print(dataset["congestion_level"].value_counts())
`,
  },
  {
    path: 'models/train_ann.py',
    phase: 'Phase 3: Preprocessing & ANN Training',
    description: 'Preprocesses data with StandardScaler, trains MLPClassifier ANN, evaluates metrics, and saves traffic_ann.pkl.',
    code: `import os
import joblib
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURES = ["vehicle_count", "avg_wait_time", "traffic_density"]
TARGET = "congestion_level"


def train_and_save_model(
    csv_path: str = "data/traffic_dataset.csv",
    model_path: str = "models/traffic_ann.pkl",
) -> None:
    df = pd.read_csv(csv_path)
    df = df.dropna(subset=FEATURES + [TARGET])
    df = df[(df["vehicle_count"] >= 0) & (df["avg_wait_time"] >= 0) & (df["traffic_density"] >= 0)]

    X = df[FEATURES]
    y = df[TARGET]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    pipeline = Pipeline([
        ("scaler", StandardScaler()),
        ("ann", MLPClassifier(
            hidden_layer_sizes=(12, 8),
            activation="relu",
            solver="adam",
            max_iter=400,
            random_state=42,
        )),
    ])

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    print(f"Test Accuracy: {accuracy_score(y_test, y_pred) * 100:.2f}%")
    print("\\nClassification Report:")
    print(classification_report(y_test, y_pred))
    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred, labels=["Low", "Medium", "High"]))

    os.makedirs(os.path.dirname(model_path), exist_ok=True)
    joblib.dump(pipeline, model_path)
    print(f"Saved trained ANN pipeline -> {model_path}")


if __name__ == "__main__":
    train_and_save_model()
`,
  },
  {
    path: 'fuzzy/fuzzy_controller.py',
    phase: 'Phase 4: Mamdani Fuzzy Logic Controller',
    description: 'Uses scikit-fuzzy membership functions, 11 rules, and centroid defuzzification to compute green signal duration.',
    code: `import numpy as np
import skfuzzy as fuzz
from skfuzzy import control as ctrl


class FuzzySignalController:
    def __init__(self) -> None:
        self.congestion = ctrl.Antecedent(np.arange(0, 101, 1), "congestion")
        self.wait_time = ctrl.Antecedent(np.arange(0, 121, 1), "wait_time")
        self.density = ctrl.Antecedent(np.arange(0, 101, 1), "density")
        self.green_duration = ctrl.Consequent(np.arange(10, 61, 1), "green_duration")

        # Membership functions
        self.congestion["low"] = fuzz.trapmf(self.congestion.universe, [0, 0, 20, 42])
        self.congestion["medium"] = fuzz.trimf(self.congestion.universe, [25, 50, 75])
        self.congestion["high"] = fuzz.trapmf(self.congestion.universe, [58, 78, 100, 100])

        self.wait_time["short"] = fuzz.trapmf(self.wait_time.universe, [0, 0, 15, 36])
        self.wait_time["moderate"] = fuzz.trimf(self.wait_time.universe, [22, 50, 78])
        self.wait_time["long"] = fuzz.trapmf(self.wait_time.universe, [62, 86, 120, 120])

        self.density["sparse"] = fuzz.trapmf(self.density.universe, [0, 0, 18, 40])
        self.density["moderate"] = fuzz.trimf(self.density.universe, [25, 50, 75])
        self.density["dense"] = fuzz.trapmf(self.density.universe, [60, 80, 100, 100])

        self.green_duration["short"] = fuzz.trapmf(self.green_duration.universe, [10, 10, 15, 26])
        self.green_duration["moderate"] = fuzz.trimf(self.green_duration.universe, [20, 34, 48])
        self.green_duration["long"] = fuzz.trapmf(self.green_duration.universe, [40, 52, 60, 60])

        rules = [
            ctrl.Rule(self.congestion["low"] & self.wait_time["short"], self.green_duration["short"]),
            ctrl.Rule(self.congestion["low"] & self.density["sparse"], self.green_duration["short"]),
            ctrl.Rule(self.congestion["low"] & self.wait_time["moderate"], self.green_duration["moderate"]),
            ctrl.Rule(self.congestion["low"] & self.wait_time["long"], self.green_duration["moderate"]),
            ctrl.Rule(self.congestion["medium"] & self.wait_time["short"], self.green_duration["moderate"]),
            ctrl.Rule(self.congestion["medium"] & self.wait_time["moderate"], self.green_duration["moderate"]),
            ctrl.Rule(self.congestion["medium"] & self.density["dense"], self.green_duration["long"]),
            ctrl.Rule(self.congestion["medium"] & self.wait_time["long"], self.green_duration["long"]),
            ctrl.Rule(self.congestion["high"] & self.wait_time["moderate"], self.green_duration["long"]),
            ctrl.Rule(self.congestion["high"] | self.density["dense"], self.green_duration["long"]),
            ctrl.Rule(self.wait_time["long"] & self.density["moderate"], self.green_duration["long"]),
        ]

        self.system = ctrl.ControlSystem(rules)

    def calculate_green_duration(self, congestion_score: float, avg_wait: float, density: float) -> int:
        sim = ctrl.ControlSystemSimulation(self.system)
        sim.input["congestion"] = float(np.clip(congestion_score, 0, 100))
        sim.input["wait_time"] = float(np.clip(avg_wait, 0, 120))
        sim.input["density"] = float(np.clip(density, 0, 100))
        sim.compute()
        return int(round(np.clip(sim.output["green_duration"], 10, 60)))


if __name__ == "__main__":
    fc = FuzzySignalController()
    print("Low traffic green:", fc.calculate_green_duration(18, 10, 20), "s")
    print("High traffic green:", fc.calculate_green_duration(88, 72, 85), "s")
`,
  },
  {
    path: 'traffic/signal_controller.py',
    phase: 'Phase 5: Adaptive Traffic Signal Controller',
    description: 'Coordinates ANN prediction + Fuzzy duration with min/max bounds and starvation prevention.',
    code: `import joblib
import pandas as pd
from fuzzy.fuzzy_controller import FuzzySignalController

ROADS = ["North", "East", "South", "West"]
MIN_GREEN = 10
MAX_GREEN = 60
FIXED_GREEN = 30
MAX_STARVATION_CYCLES = 3
MAX_STARVATION_WAIT = 75.0


class AdaptiveSignalController:
    def __init__(self, model_path: str = "models/traffic_ann.pkl") -> None:
        self.ann_pipeline = joblib.load(model_path)
        self.fuzzy = FuzzySignalController()

    def predict_congestion(self, vehicle_count: int, avg_wait: float, density: float) -> tuple[str, float]:
        sample = pd.DataFrame([{
            "vehicle_count": vehicle_count,
            "avg_wait_time": avg_wait,
            "traffic_density": density,
        }])
        classes = list(self.ann_pipeline.classes_)
        probs = self.ann_pipeline.predict_proba(sample)[0]
        prob_map = dict(zip(classes, probs))
        level = classes[int(probs.argmax())]
        score = prob_map.get("Low", 0.0) * 16 + prob_map.get("Medium", 0.0) * 52 + prob_map.get("High", 0.0) * 90
        return level, round(float(score), 1)

    def select_next_phase(self, mode: str, current_road: str, road_metrics: dict) -> dict:
        if mode == "fixed":
            idx = ROADS.index(current_road)
            next_road = ROADS[(idx + 1) % len(ROADS)]
            return {"road": next_road, "green_duration": FIXED_GREEN, "congestion": "Fixed"}

        best_road = None
        best_score = -1e9
        best_payload = None

        for road in ROADS:
            if road == current_road:
                continue
            m = road_metrics[road]
            level, score = self.predict_congestion(m["vehicle_count"], m["avg_wait_time"], m["traffic_density"])
            green = self.fuzzy.calculate_green_duration(score, m["avg_wait_time"], m["traffic_density"])
            green = max(MIN_GREEN, min(MAX_GREEN, green))

            starvation = m["vehicle_count"] > 0 and (
                m["cycles_since_served"] >= MAX_STARVATION_CYCLES or m["max_wait_time"] >= MAX_STARVATION_WAIT
            )
            priority = -1 if m["vehicle_count"] == 0 else (
                score * 0.5 + m["avg_wait_time"] * 0.45 + m["cycles_since_served"] * 12 + (120 if starvation else 0)
            )
            if priority > best_score:
                best_score = priority
                best_road = road
                best_payload = {"road": road, "green_duration": green, "congestion": level, "score": score}

        return best_payload
`,
  },
  {
    path: 'database/db.py',
    phase: 'Phase 9: SQLite Database Integration',
    description: 'Initializes SQLite tables for cycle history and benchmark runs.',
    code: `import os
import sqlite3

DB_PATH = os.path.join("database", "traffic_history.db")


def get_connection() -> sqlite3.Connection:
    os.makedirs("database", exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS signal_cycles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                sim_time REAL NOT NULL,
                road TEXT NOT NULL,
                mode TEXT NOT NULL,
                vehicle_count INTEGER NOT NULL,
                avg_wait_time REAL NOT NULL,
                traffic_density REAL NOT NULL,
                predicted_congestion TEXT NOT NULL,
                green_duration INTEGER NOT NULL,
                vehicles_cleared INTEGER NOT NULL
            )
        """)


def insert_cycle_record(record: dict) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO signal_cycles
            (sim_time, road, mode, vehicle_count, avg_wait_time, traffic_density, predicted_congestion, green_duration, vehicles_cleared)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["sim_time"],
                record["road"],
                record["mode"],
                record["vehicle_count"],
                record["avg_wait_time"],
                record["traffic_density"],
                record["predicted_congestion"],
                record["green_duration"],
                record["vehicles_cleared"],
            ),
        )


def fetch_recent_cycles(limit: int = 50) -> list[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM signal_cycles ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
        return [dict(r) for r in rows]
`,
  },
  {
    path: 'app.py',
    phase: 'Phase 7: Flask Application Entry Point',
    description: 'Initializes SQLite DB, registers traffic routes, and serves the dashboard on port 5000.',
    code: `from flask import Flask, render_template, jsonify, request
from database.db import init_db, fetch_recent_cycles

app = Flask(__name__)
init_db()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/history", methods=["GET"])
def get_history():
    limit = request.args.get("limit", default=50, type=int)
    return jsonify({"records": fetch_recent_cycles(limit)})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
`,
  },
  {
    path: 'tests/test_fuzzy.py',
    phase: 'Phase 10: Unit Verification Tests',
    description: 'Verifies fuzzy green durations stay bounded [10, 60] and scale monotonically with congestion.',
    code: `from fuzzy.fuzzy_controller import FuzzySignalController


def test_fuzzy_monotonic_bounds():
    fc = FuzzySignalController()
    low_green = fc.calculate_green_duration(congestion_score=15, avg_wait=8, density=18)
    med_green = fc.calculate_green_duration(congestion_score=50, avg_wait=45, density=52)
    high_green = fc.calculate_green_duration(congestion_score=90, avg_wait=85, density=88)

    assert 10 <= low_green <= 60
    assert 10 <= med_green <= 60
    assert 10 <= high_green <= 60
    assert low_green < med_green < high_green
    print(f"Passed: low={low_green}s, med={med_green}s, high={high_green}s")


if __name__ == "__main__":
    test_fuzzy_monotonic_bounds()
`,
  },
];
