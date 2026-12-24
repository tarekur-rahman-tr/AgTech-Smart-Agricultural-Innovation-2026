"""
Tests for the AI service. They replace the real models with small fakes,
so they need no internet and no GPU. Run with:  pytest
"""
import io
import sys
import types
from pathlib import Path

import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# ---- a fake "transformers" module, set up before main.py is imported ----
state = {"fail_models": set(), "fail_revisions": set(), "scores": {}, "calls": []}


def fake_pipeline(task, model=None, device=None, revision=None, **_):
    state["calls"].append((model, revision))
    if model in state["fail_models"]:
        raise OSError(f"cannot download {model}")
    if revision and model in state["fail_revisions"]:
        raise OSError(f"revision {revision} not found")

    def classify(_image, top_k=None):
        return [{"label": l, "score": s} for l, s in state["scores"][model]]

    return classify


fake = types.ModuleType("transformers")
fake.pipeline = fake_pipeline
sys.modules["transformers"] = fake

import main  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

PV = "neghani/plantvillage-resnet18"
CL = "wambugu71/crop_leaf_diseases_vit"


def jpeg(size=(40, 40)):
    buf = io.BytesIO()
    Image.new("RGB", size, (30, 160, 60)).save(buf, "JPEG")
    return buf.getvalue()


@pytest.fixture(autouse=True)
def reset():
    state.update(fail_models=set(), fail_revisions=set(), calls=[])
    state["scores"] = {
        PV: [("Tomato___Late_blight", 0.80), ("Tomato___healthy", 0.10),
             ("Potato___Late_blight", 0.06), ("Apple___Apple_scab", 0.04)],
        CL: [("Rice___Leaf_Blast", 0.90), ("Rice___Healthy", 0.04), ("Rice___Brown_Spot", 0.02),
             ("Wheat___Brown_Rust", 0.02), ("Invalid", 0.02)],
    }
    main.classifiers.clear()
    main.load_errors.clear()
    yield


def post(client, crop, data=None, content_type="image/jpeg"):
    return client.post("/predict", data={"crop": crop},
                       files={"image": ("leaf.jpg", data or jpeg(), content_type)})


def test_rice_uses_the_crop_leaf_model():
    with TestClient(main.app) as c:
        r = post(c, "Rice")
        body = r.json()
        assert r.status_code == 200
        assert body["status"] == "detected"
        assert body["disease"] == "Rice___Leaf_Blast"
        assert body["confidence"] == 90.0
        assert all(p["label"].startswith("Rice___") for p in body["predictions"])


def test_wheat_low_confidence_is_not_sure():
    state["scores"][CL] = [("Wheat___Yellow_Rust", 0.40), ("Wheat___Healthy", 0.35),
                           ("Rice___Healthy", 0.25)]
    with TestClient(main.app) as c:
        body = post(c, "Wheat").json()
        assert body["status"] == "not_sure"
        assert body["disease"] is None
        assert body["predictions"][0]["label"] == "Wheat___Yellow_Rust"


def test_a_photo_that_is_not_a_leaf_is_rejected_politely():
    state["scores"][CL] = [("Invalid", 0.93), ("Rice___Healthy", 0.07)]
    with TestClient(main.app) as c:
        body = post(c, "Rice").json()
        assert body["status"] == "not_sure"
        assert "not look like a clear leaf" in body["message"]


def test_tomato_uses_plantvillage_and_ignores_other_crops():
    with TestClient(main.app) as c:
        body = post(c, "Tomato").json()
        assert body["disease"] == "Tomato___Late_blight"
        assert [p["label"] for p in body["predictions"]] == ["Tomato___Late_blight", "Tomato___healthy"]


def test_input_checks():
    with TestClient(main.app) as c:
        assert post(c, "Banana").status_code == 400
        assert post(c, "Rice", content_type="application/pdf").status_code == 400
        assert post(c, "Rice", data=b"not an image").status_code == 400
        assert post(c, "Rice", data=b"x" * (5 * 1024 * 1024 + 1)).status_code == 413


def test_service_starts_even_if_one_model_cannot_load():
    state["fail_models"].add(CL)
    with TestClient(main.app) as c:
        rice = post(c, "Rice")
        assert rice.status_code == 503
        assert "not ready" in rice.json()["detail"]
        assert "cannot download" in rice.json()["detail"]
        assert post(c, "Tomato").status_code == 200          # the other model still works
        health = c.get("/health").json()
        assert health["models"]["cropleaf"]["loaded"] is False
        assert health["models"]["plantvillage"]["loaded"] is True
        assert "cannot download" in health["models"]["cropleaf"]["error"]
        assert "Rice" not in health["available_crops"]
        assert "Tomato" in health["available_crops"]


def test_old_revision_missing_falls_back_to_default():
    state["fail_revisions"].add(PV)
    with TestClient(main.app) as c:
        assert post(c, "Tomato").status_code == 200
    assert (PV, "v1.2") in state["calls"] and (PV, None) in state["calls"]


def test_health_and_crops_lists():
    with TestClient(main.app) as c:
        health = c.get("/health").json()
        assert health["model_loaded"] is True
        assert {"Rice", "Wheat", "Tomato", "Potato", "Corn"} <= set(health["available_crops"])
        crops = {x["name"]: x["available"] for x in c.get("/crops").json()["crops"]}
        assert crops["Rice"] and crops["Wheat"] and crops["Tomato"]
