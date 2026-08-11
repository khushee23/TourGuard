import os
from typing import List

from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel

load_dotenv()
app = FastAPI(title="TourGuard ML Service")

RISK_LABELS = [
    "violence or crime",
    "theft or scam targeting tourists",
    "civil unrest or protest",
    "natural disaster or severe weather",
    "general safety concern",
    "unrelated / no safety concern",
]

NON_RISK_LABEL = "unrelated / no safety concern"

_classifier = None
_model_loading = False
_model_error = None


def _load_classifier():
    global _classifier, _model_loading, _model_error
    _model_loading = True
    try:
        from transformers import pipeline

        model_name = os.environ.get("ZERO_SHOT_MODEL", "facebook/bart-large-mnli")
        _classifier = pipeline("zero-shot-classification", model=model_name)
    except Exception as exc:  
        _model_error = str(exc)
    finally:
        _model_loading = False


@app.on_event("startup")
def _startup_load_model():
    import threading

    threading.Thread(target=_load_classifier, daemon=True).start()


def get_classifier():
    if _classifier is None and not _model_loading:
        _load_classifier()
    while _model_loading:
        import time

        time.sleep(0.5)
    if _classifier is None:
        raise RuntimeError(_model_error or "Model failed to load")
    return _classifier


class ClassifyRequest(BaseModel):
    articles: List[str]


class ClassifyResponse(BaseModel):
    newsRiskScore: float
    labels: list


@app.get("/health")
def health():
    if _classifier is not None:
        return {"status": "ok", "modelReady": True}
    if _model_loading:
        return {"status": "loading", "modelReady": False}
    if _model_error:
        return {"status": "error", "modelReady": False, "error": _model_error}
    return {"status": "starting", "modelReady": False}


@app.post("/classify", response_model=ClassifyResponse)
def classify(req: ClassifyRequest):
    if not req.articles:
        return ClassifyResponse(newsRiskScore=0, labels=[])

    classifier = get_classifier()
    texts = req.articles[:20]  

    outputs = classifier(texts, RISK_LABELS, multi_label=True)
    if isinstance(outputs, dict):  
        outputs = [outputs]

    results = []
    risk_scores = []
    for output in outputs:
        top_label = output["labels"][0]
        top_score = output["scores"][0]

        risk_contribution = 0.0 if top_label == NON_RISK_LABEL else top_score * 100

        results.append({"label": top_label, "score": round(top_score, 3)})
        risk_scores.append(risk_contribution)

    avg_risk = _combine_scores_or(risk_scores)
    return ClassifyResponse(newsRiskScore=round(avg_risk, 2), labels=results)

SEVERITY_EXPONENT = 2


def _compress_score(score):
    normalized = min(max(score, 0), 100) / 100
    return (normalized ** SEVERITY_EXPONENT) * 100

def _combine_scores_or(scores):
    if not scores:
        return 0.0
    survival_product = 1.0
    for s in scores:
        survival_product *= 1 - (_compress_score(s) / 100)
    return (1 - survival_product) * 100


@app.get("/anomaly/{destination_id}")
def anomaly(destination_id: str):
    import pymongo
    import statistics

    mongo_uri = os.environ.get("MONGODB_URI", "mongodb://localhost:27017/tourguard")
    db_name = os.environ.get("MONGODB_DB_NAME", "tourguard")

    try:
        client = pymongo.MongoClient(mongo_uri, serverSelectionTimeoutMS=3000)
        db = client[db_name]

        from bson import ObjectId

        history = list(
            db.riskanalyses.find({"destination": ObjectId(destination_id)})
            .sort("createdAt", -1)
            .limit(30)
        )
    except Exception as exc:
        print(f"[anomaly] Falling back to insufficientData: {exc}")
        return {"anomalyScore": 0, "insufficientData": True}

    if len(history) < 5:
        return {"anomalyScore": 0, "insufficientData": True}

    scores = [h["riskScore"] for h in history]
    latest = scores[0]
    baseline = scores[1:]

    mean = statistics.mean(baseline)
    stdev = statistics.pstdev(baseline) or 1.0

    z_score = (latest - mean) / stdev
    # Map z-score to a bounded 0-100 anomaly score
    anomaly_score = max(0, min(100, round((z_score / 3) * 100, 2)))

    return {"anomalyScore": anomaly_score, "insufficientData": False, "sampleSize": len(baseline)}
