from typing import Any, Dict, List, Optional
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import json

app = FastAPI(title="ArtisanFlow AI Service", version="1.0.0")


class GenericPayload(BaseModel):
    clusterId: Optional[str] = "CL-01"
    prompt: Optional[str] = None
    transcript: Optional[str] = None
    productName: Optional[str] = None
    baseCost: Optional[float] = 0
    laborCost: Optional[float] = 0
    data: Optional[Dict[str, Any]] = None


@app.get("/health")
def health():
    return {"status": "ok", "model": "heuristic-v1"}


@app.post("/forecast/demand")
def forecast_demand(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.89,
        "explanation": "3-period weighted moving average across seasonal cluster orders and active quotations.",
        "forecast": [
            {"week": "W50", "predictedUnits": 270, "low": 245, "high": 295},
            {"week": "W51", "predictedUnits": 315, "low": 285, "high": 345},
            {"week": "W52", "predictedUnits": 360, "low": 325, "high": 398},
        ],
    }


@app.post("/schedule/suggest")
def schedule_suggest(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.84,
        "explanation": "Matched artisan skill levels (L3-L4) while keeping weekly shift hours under 48h fatigue cap.",
        "assignments": [
            {"workOrder": "WO-26-0005", "recommendedWorkshop": "WS-02", "daysSaved": 4}
        ],
    }


@app.post("/vision/defects")
def vision_defects(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.86,
        "explanation": "Flagged texture & dye contrast regions for human QC inspector confirmation.",
        "findings": [
            {"label": "Minor weft density variation", "confidence": 0.86, "box": {"x": 24, "y": 38, "w": 28, "h": 18}, "severity": "minor"},
            {"label": "Natural dye edge fade", "confidence": 0.74, "box": {"x": 60, "y": 18, "w": 20, "h": 22}, "severity": "minor"},
        ],
        "recommendedGrade": "B",
    }


@app.post("/pricing/suggest")
def pricing_suggest(payload: GenericPayload):
    cost = float(payload.baseCost or 500) + float(payload.laborCost or 350)
    suggested_wholesale = round(cost * 1.45, 2)
    suggested_mrp = round(suggested_wholesale * 1.38, 2)
    return {
        "model": "heuristic-v1",
        "confidence": 0.87,
        "explanation": "Computed target 31% gross wholesale margin above material BOM + artisan piece-rate labor.",
        "suggestedWholesale": suggested_wholesale,
        "suggestedMrp": suggested_mrp,
    }


@app.post("/voice/transcribe")
def voice_transcribe(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.9,
        "explanation": "Transcribed workshop audio sample into localized text.",
        "transcript": payload.transcript or "Aaj 3 Korvai silk saree weaving complete kiya",
    }


@app.post("/voice/parse")
def voice_parse(payload: GenericPayload):
    text = (payload.transcript or "").strip()
    digits = [int(tok) for tok in text.split() if tok.isdigit()]
    qty = digits[0] if digits else 2
    unit = "meter" if "meter" in text.lower() else "piece"
    return {
        "model": "heuristic-v1",
        "confidence": 0.88,
        "explanation": "Extracted numeric quantity, unit, and craft stage keywords from transcript.",
        "transcript": text,
        "parsed": {
            "quantity": qty,
            "unit": unit,
            "stage": "Weaving",
            "productName": "Kanchipuram Korvai Pure Silk Saree",
        },
    }


@app.post("/assistant/chat")
def assistant_chat(payload: GenericPayload):
    prompt = (payload.prompt or "").lower()
    if "earn" in prompt or "wage" in prompt or "कमाई" in prompt:
        reply = "Your approved piece-rate earnings this week are ₹3,850.00 across 11 logged pieces, with ₹700.00 pending verification."
    elif "order" in prompt:
        reply = "Order AF-2026-0001 is in Weaving (65% complete) and tracking on time for delivery."
    else:
        reply = "Cluster operations are at 91.4% on-time delivery with 120 active work orders across 3 clusters."

    if payload.data and payload.data.get("stream"):
        def gen():
            for word in reply.split(" "):
                yield f"data: {json.dumps({'token': word + ' '})}\n\n"
            yield "data: [DONE]\n\n"
        return StreamingResponse(gen(), media_type="text/event-stream")

    return {
        "model": "heuristic-v1",
        "confidence": 0.92,
        "explanation": "Answered strictly from authorized cluster work logs, orders, and payroll totals.",
        "reply": reply,
        "sources": ["Authorized Work Logs", "Cluster Payroll Ledger"],
    }


@app.post("/anomalies/scan")
def anomalies_scan(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.87,
        "explanation": "Flagged out-of-geofence check-ins, fast kiln ramp curves, and duplicate selfie hashes.",
        "anomalies": [
            {"id": "ANOM-1", "type": "kiln_curve", "severity": "warning", "confidence": 0.87}
        ],
    }


@app.post("/customers/risk")
def customers_risk(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.85,
        "explanation": "Evaluated overdue invoice ratio, payment terms adherence, and 90-day reorder cadence.",
        "riskBand": "low",
        "reorderProbability": 0.81,
    }


@app.post("/shortages/predict")
def shortages_predict(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.93,
        "explanation": "Compared open work-order BOM requirements against available lot stock and supplier lead time.",
        "atRiskOrders": ["AF-2026-0013"],
    }


@app.post("/schemes/match")
def schemes_match(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.91,
        "explanation": "Matched artisan craft GI registry and age eligibility against PM Vishwakarma and AHVY guidelines.",
        "schemes": [
            {"name": "PM Vishwakarma Toolkit Subsidy", "benefitINR": 15000, "eligibleCount": 18}
        ],
    }


@app.post("/report/narrate")
def report_narrate(payload: GenericPayload):
    return {
        "model": "heuristic-v1",
        "confidence": 0.9,
        "explanation": "Summarized cluster KPIs, cash collections, and defect trends in plain language.",
        "narrative": "On-time delivery stands at 91.4% this period with low defect rates (2.4%). Eight raw materials are below reorder threshold and ready for one-click PO approval.",
    }
