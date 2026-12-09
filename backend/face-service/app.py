
import base64
import os

import cv2
import numpy as np
from flask import Flask, jsonify, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DETECTOR_PATH = os.path.join(
    BASE_DIR, "models", "face_detection_yunet_2023mar.onnx"
)
RECOGNIZER_PATH = os.path.join(
    BASE_DIR, "models", "face_recognition_sface_2021dec.onnx"
)

# Lower threshold than the previous 0.8 to handle phone-camera compression.
FACE_SCORE_THRESHOLD = 0.55
NMS_THRESHOLD = 0.30

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024

detector = None
recognizer = None


def load_models():
    global detector, recognizer

    if not os.path.isfile(DETECTOR_PATH):
        raise RuntimeError("YuNet face detection model is missing.")

    if not os.path.isfile(RECOGNIZER_PATH):
        raise RuntimeError("SFace recognition model is missing.")

    detector = cv2.FaceDetectorYN_create(
        DETECTOR_PATH,
        "",
        (320, 320),
        FACE_SCORE_THRESHOLD,
        NMS_THRESHOLD,
        5000,
    )

    detector.setScoreThreshold(FACE_SCORE_THRESHOLD)
    detector.setNMSThreshold(NMS_THRESHOLD)

    recognizer = cv2.FaceRecognizerSF_create(
        RECOGNIZER_PATH,
        "",
    )

    print("YuNet face detector loaded.")
    print("SFace face recognizer loaded.")
    print("Face confidence threshold:", FACE_SCORE_THRESHOLD)


def decode_image(value):
    if not isinstance(value, str):
        raise ValueError("A face photo is required.")

    # Accept either raw base64 or a data URL.
    if value.startswith("data:image/"):
        try:
            value = value.split(",", 1)[1]
        except IndexError:
            raise ValueError("Invalid image data URL.")

    if len(value) < 100:
        raise ValueError("The captured face photo is empty.")

    try:
        raw = base64.b64decode(value, validate=True)
    except Exception as exc:
        raise ValueError("The face photo is not valid base64.") from exc

    if not raw:
        raise ValueError("The face photo is empty.")

    if len(raw) > 5 * 1024 * 1024:
        raise ValueError("Face photo must be no larger than 5 MB.")

    image = cv2.imdecode(
        np.frombuffer(raw, dtype=np.uint8),
        cv2.IMREAD_COLOR,
    )

    if image is None:
        raise ValueError("Could not decode the captured photo.")

    if image.size == 0:
        raise ValueError("The captured photo is empty.")

    return image


def make_image_variants(image):
    """
    Try the original image, its mirror, and common camera rotations.
    Each variant stays paired with its own detection coordinates.
    """
    return [
        ("original", np.ascontiguousarray(image)),
        ("mirrored", np.ascontiguousarray(cv2.flip(image, 1))),
        (
            "rotated_90",
            np.ascontiguousarray(
                cv2.rotate(image, cv2.ROTATE_90_CLOCKWISE)
            ),
        ),
        (
            "rotated_270",
            np.ascontiguousarray(
                cv2.rotate(image, cv2.ROTATE_90_COUNTERCLOCKWISE)
            ),
        ),
        (
            "rotated_180",
            np.ascontiguousarray(
                cv2.rotate(image, cv2.ROTATE_180)
            ),
        ),
    ]


def detect_best_face(image):
    """
    Return the best detection and the exact image orientation
    on which its coordinates were produced.
    """
    best = None

    for variant_name, variant in make_image_variants(image):
        height, width = variant.shape[:2]

        detector.setInputSize((width, height))
        _, faces = detector.detect(variant)

        if faces is None or len(faces) == 0:
            app.logger.info(
                "No face in %s orientation (%sx%s)",
                variant_name,
                width,
                height,
            )
            continue

        scores = faces[:, 14]
        best_index = int(np.argmax(scores))
        best_score = float(scores[best_index])

        candidate = {
            "name": variant_name,
            "image": variant,
            "faces": faces,
            "score": best_score,
        }

        if best is None or candidate["score"] > best["score"]:
            best = candidate

    return best


@app.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "SAI local face service",
    })


@app.post("/embedding")
def embedding():
    try:
        payload = request.get_json(silent=True) or {}
        image = decode_image(payload.get("image"))

        height, width = image.shape[:2]

        app.logger.info(
            "Received face image: width=%s height=%s",
            width,
            height,
        )

        best = detect_best_face(image)

        if best is None:
            app.logger.warning(
                "No face found in any orientation. Image size: %sx%s",
                width,
                height,
            )
            return jsonify({
                "message": (
                    "The face detector could not find a face in the "
                    "captured image. Please retake the photo."
                ),
                "imageWidth": width,
                "imageHeight": height,
            }), 422

        faces = best["faces"]

        app.logger.info(
            "Best face detection: orientation=%s score=%.3f count=%s",
            best["name"],
            best["score"],
            len(faces),
        )

        if len(faces) != 1:
            return jsonify({
                "message": (
                    "More than one face was detected. "
                    "Make sure only one person is visible."
                )
            }), 422

        if best["score"] < FACE_SCORE_THRESHOLD:
            return jsonify({
                "message": (
                    "Face detection confidence is too low. "
                    "Please retake the photo."
                )
            }), 422

        # Use the same image orientation that produced the face coordinates.
        aligned = recognizer.alignCrop(
            best["image"],
            faces[0],
        )

        feature = recognizer.feature(aligned)
        feature = feature.flatten().astype(np.float32)

        norm = float(np.linalg.norm(feature))

        if not np.isfinite(norm) or norm == 0:
            return jsonify({
                "message": "Could not process this face. Please try again."
            }), 422

        normalized = (feature / norm).tolist()

        return jsonify({
            "embedding": normalized,
            "detected": True,
            "confidence": round(best["score"], 4),
        })

    except ValueError as exc:
        return jsonify({"message": str(exc)}), 400

    except Exception:
        app.logger.exception("Face embedding failed")
        return jsonify({
            "message": "Face processing failed. Check the Python terminal."
        }), 500


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({
        "message": "The uploaded photo is too large. Please retake it."
    }), 413


if __name__ == "__main__":
    load_models()
    app.run(
        host="127.0.0.1",
        port=5001,
        debug=False,
    )
