
from contextlib import asynccontextmanager
from io import BytesIO

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from PIL import Image, UnidentifiedImageError
from transformers import pipeline


classifier = None

MODEL_NAME = "neghani/plantvillage-resnet18"
CONFIDENCE_THRESHOLD = 0.50

SUPPORTED_CROPS = {
    "Apple": "Apple___",
    "Blueberry": "Blueberry___",
    "Cherry": "Cherry_(including_sour)___",
    "Corn": "Corn_(maize)___",
    "Grape": "Grape___",
    "Orange": "Orange___",
    "Peach": "Peach___",
    "Bell Pepper": "Pepper,_bell___",
    "Potato": "Potato___",
    "Raspberry": "Raspberry___",
    "Soybean": "Soybean___",
    "Squash": "Squash___",
    "Strawberry": "Strawberry___",
    "Tomato": "Tomato___"
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    global classifier

    print("Loading Plant Disease AI model...")

    classifier = pipeline(
        "image-classification",
        model=MODEL_NAME,
        revision="v1.2",
        device=-1
    )

    print("Plant Disease AI model loaded!")

    yield


app = FastAPI(
    title="AgTech Plant Disease AI",
    lifespan=lifespan
)


@app.get("/")
def home():
    return {"message": "AgTech AI Service is running"}


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": classifier is not None
    }


@app.get("/crops")
def crops():
    return {
        "crops": list(SUPPORTED_CROPS.keys())
    }


@app.post("/predict")
async def predict(
    image: UploadFile = File(...),
    crop: str = Form(...)
):

    if classifier is None:
        raise HTTPException(
            status_code=503,
            detail="AI model is not ready"
        )

    if crop not in SUPPORTED_CROPS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported crop selection"
        )

    if image.content_type not in [
        "image/jpeg",
        "image/png",
        "image/webp"
    ]:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG or WebP images are allowed"
        )

    image_bytes = await image.read()

    if len(image_bytes) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Image must be smaller than 5 MB"
        )

    try:
        leaf_image = Image.open(
            BytesIO(image_bytes)
        ).convert("RGB")

    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail="Invalid image file"
        )

    all_predictions = classifier(
        leaf_image,
        top_k=None
    )

    crop_prefix = SUPPORTED_CROPS[crop]

    predictions = [
        item for item in all_predictions
        if item["label"].startswith(crop_prefix)
    ]

    if not predictions:
        raise HTTPException(
            status_code=422,
            detail="No matching predictions found for this crop."
        )

    predictions.sort(
        key=lambda item: item["score"],
        reverse=True
    )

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
            {
                "label": item["label"],
                "confidence": round(
                    float(item["score"]) * 100, 2
                )
            }
            for item in predictions
        ]
    }
