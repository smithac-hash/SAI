import os
import urllib.request

MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
os.makedirs(MODEL_DIR, exist_ok=True)

MODELS = {
    "face_detection_yunet_2023mar.onnx":
        "https://github.com/opencv/opencv_zoo/raw/refs/heads/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx",
    "face_recognition_sface_2021dec.onnx":
        "https://github.com/opencv/opencv_zoo/raw/refs/heads/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx",
}

for filename, url in MODELS.items():
    destination = os.path.join(MODEL_DIR, filename)
    if os.path.exists(destination) and os.path.getsize(destination) > 100_000:
        print(f"Already downloaded: {filename}")
        continue
    print(f"Downloading {filename}...")
    urllib.request.urlretrieve(url, destination)
    if os.path.getsize(destination) <= 100_000:
        raise RuntimeError(f"Downloaded model looks incomplete: {filename}")
    print(f"Saved: {destination}")

print("Face models are ready.")
