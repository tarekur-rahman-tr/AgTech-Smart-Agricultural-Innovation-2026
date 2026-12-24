"""
AgTech Plant Disease AI service.

Two pre-trained Hugging Face models are used:
  * "plantvillage" - PlantVillage ResNet18 (Apple, Tomato, Potato, Corn, ...)
  * "cropleaf"     - crop leaf disease ViT (Rice, Wheat, and also Corn, Potato)

Each crop below says which model answers for it and which label prefix belongs to it.
If one model cannot be loaded (for example no internet on first start), the service
still starts and the crops of the other model keep working. /health shows what happened.
"""
import os
from contextlib import asynccontextmanager
from io import BytesIO

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from PIL import Image, UnidentifiedImageError
from transformers import pipeline

CONFIDENCE_THRESHOLD = 0.50
MAX_IMAGE_BYTES = 5 * 1024 * 1024

# model key -> where it comes from
MODEL_SOURCES = {
    "plantvillage": {
        "name": os.getenv("PLANTVILLAGE_MODEL", "neghani/plantvillage-resnet18"),
        # first try this revision, then the default one if it does not exist
        "revision": os.getenv("PLANTVILLAGE_REVISION", "v1.2"),
    },
    "cropleaf": {
        "name": os.getenv("CROPLEAF_MODEL", "wambugu71/crop_leaf_diseases_vit"),
        "revision": None,
    },
}

# crop name (as the website sends it) -> model + label prefix
SUPPORTED_CROPS = {
    "Rice": {"model": "cropleaf", "prefix": "Rice___"},
    "Wheat": {"model": "cropleaf", "prefix": "Wheat___"},
    "Tomato": {"model": "plantvillage", "prefix": "Tomato___"},
    "Potato": {"model": "plantvillage", "prefix": "Potato___"},
    "Corn": {"model": "plantvillage", "prefix": "Corn_(maize)___"},
    "Apple": {"model": "plantvillage", "prefix": "Apple___"},
    "Blueberry": {"model": "plantvillage", "prefix": "Blueberry___"},
    "Cherry": {"model": "plantvillage", "prefix": "Cherry_(including_sour)___"},
    "Grape": {"model": "plantvillage", "prefix": "Grape___"},
    "Orange": {"model": "plantvillage", "prefix": "Orange___"},
    "Peach": {"model": "plantvillage", "prefix": "Peach___"},
    "Bell Pepper": {"model": "plantvillage", "prefix": "Pepper,_bell___"},
    "Raspberry": {"model": "plantvillage", "prefix": "Raspberry___"},
    "Soybean": {"model": "plantvillage", "prefix": "Soybean___"},
    "Squash": {"model": "plantvillage", "prefix": "Squash___"},
    "Strawberry": {"model": "plantvillage", "prefix": "Strawberry___"},
}

# label the cropleaf model uses for "this is not a leaf of any of my crops"
NOT_A_LEAF_LABELS = {"Invalid"}

classifiers = {}      # model key -> loaded pipeline
load_errors = {}      # model key -> why it failed


def load_model(key):
    """Load one model. Never raises: a failure is recorded and the service keeps running."""
    source = MODEL_SOURCES[key]
    attempts = [source["revision"], None] if source["revision"] else [None]
    last_error = None

    for revision in attempts:
        try:
            kwargs = {"revision": revision} if revision else {}
            print(f"Loading {key} model ({source['name']}"
                  f"{', revision ' + revision if revision else ''}) ...")
            classifiers[key] = pipeline(
                "image-classification",
                model=source["name"],
                device=-1,
                **kwargs,
            )
            load_errors.pop(key, None)
            print(f"{key} model loaded.")
            return
        except Exception as error:  # noqa: BLE001 - we want to keep going on any failure
            last_error = error
            print(f"Could not load {key} model"
                  f"{' (revision ' + revision + ')' if revision else ''}: {error}")

    load_errors[key] = str(last_error)[:300]


@asynccontextmanager
async def lifespan(app: FastAPI):
    for key in MODEL_SOURCES:
        load_model(key)
    yield


app = FastAPI(title="AgTech Plant Disease AI", lifespan=lifespan)


@app.get("/")
def home():
    return {"message": "AgTech AI Service is running"}


@app.get("/health")
def health():
    return {
        "status": "healthy" if classifiers else "no_model_loaded",
        "model_loaded": bool(classifiers),
        "models": {
            key: {
                "loaded": key in classifiers,
                "source": MODEL_SOURCES[key]["name"],
                "error": load_errors.get(key),
            }
            for key in MODEL_SOURCES
        },
        "available_crops": [
            crop for crop, info in SUPPORTED_CROPS.items() if info["model"] in classifiers
        ],
    }


@app.get("/crops")
def crops():
    return {
        "crops": [
            {"name": crop, "available": info["model"] in classifiers}
            for crop, info in SUPPORTED_CROPS.items()
        ]
    }


def not_sure(crop, message, predictions=None, confidence=0.0):
    return {
        "success": True,
        "crop": crop,
        "status": "not_sure",
        "disease": None,
        "confidence": round(confidence * 100, 2),
        "message": message,
        "predictions": predictions or [],
    }


@app.post("/predict")
async def predict(image: UploadFile = File(...), crop: str = Form(...)):
    if crop not in SUPPORTED_CROPS:
        raise HTTPException(status_code=400, detail="Unsupported crop selection")

    info = SUPPORTED_CROPS[crop]
    classifier = classifiers.get(info["model"])

    if classifier is None:
        reason = load_errors.get(info["model"])
        raise HTTPException(
            status_code=503,
            detail=(
                f"The AI model for {crop} is not ready."
                + (f" Reason: {reason}" if reason else " It is still loading.")
            ),
        )

    if image.content_type not in ["image/jpeg", "image/png", "image/webp"]:
        raise HTTPException(status_code=400, detail="Only JPG, PNG or WebP images are allowed")

    image_bytes = await image.read()

    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image must be smaller than 5 MB")

    try:
        leaf_image = Image.open(BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Invalid image file")

    all_predictions = classifier(leaf_image, top_k=None)

    # The model is sure this is not a leaf it knows
    best_overall = max(all_predictions, key=lambda item: item["score"])
    if best_overall["label"] in NOT_A_LEAF_LABELS and best_overall["score"] >= CONFIDENCE_THRESHOLD:
        return not_sure(
            crop,
            "This does not look like a clear leaf. Please upload a close, well-lit photo of one leaf.",
            confidence=float(best_overall["score"]),
        )

    predictions = [
        item for item in all_predictions if item["label"].startswith(info["prefix"])
    ]

    if not predictions:
        raise HTTPException(status_code=422, detail="No matching predictions found for this crop.")

    predictions.sort(key=lambda item: item["score"], reverse=True)
    predictions = predictions[:3]

    top_prediction = predictions[0]
    confidence = float(top_prediction["score"])
    is_confident = confidence >= CONFIDENCE_THRESHOLD

    return {
        "success": True,
        "crop": crop,
        "status": "detected" if is_confident else "not_sure",
        "disease": top_prediction["label"] if is_confident else None,
        "confidence": round(confidence * 100, 2),
        "message": (
            "Prediction generated. Please confirm with an agricultural expert."
            if is_confident
            else "Not sure. Please upload a clearer leaf image or consult an agricultural expert."
        ),
        "predictions": [
            {"label": item["label"], "confidence": round(float(item["score"]) * 100, 2)}
            for item in predictions
        ],
    }
