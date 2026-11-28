# SAI local face verification setup (Windows)

This replaces AWS Rekognition with a local Python service using OpenCV YuNet (face detection) and SFace (face embeddings). The Node backend encrypts the embedding with AES-256-GCM before saving it in MongoDB.

## Important limitations

- This is a development implementation, not a production identity-proofing system.
- It does **not** perform liveness / anti-spoof detection. A printed photo or replay may fool face matching.
- Existing athlete accounts without a stored face template are enrolled from the first successful password login after this update. That first enrollment is a migration convenience, not proof that the person is the original account owner. For real deployment, verify existing athletes through an independent process before enrollment.
- Obtain informed consent, provide a non-biometric alternative where appropriate, restrict access to biometric data, define deletion/retention procedures, and assess applicable privacy laws before real athlete use.
- Keep the encryption key secret and back it up securely. If lost, stored face templates cannot be decrypted.

## 1. Merge patch files

Copy the patch contents into the root SAI project, preserving folder structure. Do not replace `backend/.env`.

Files included:
- `backend/package.json`
- `backend/src/models/User.js`
- `backend/src/routes/authRoutes.js`
- `backend/src/utils/faceVerification.js`
- `backend/face-service/`

The existing `app/account.tsx` already captures `faceImage` and sends it to the API. Its consent text can be updated from "secured verification service" to "encrypted in SAI's backend database".

## 2. Remove AWS dependency and refresh Node packages

Open a terminal in `C:\Users\Rashm\Downloads\SAI\backend` and run:

```cmd
npm uninstall @aws-sdk/client-rekognition
npm install
```

The replacement `package.json` no longer lists AWS Rekognition. Do not manually edit `package-lock.json`; npm regenerates it.

## 3. Configure backend/.env

Keep existing `MONGODB_URI`, `JWT_SECRET`, and `PORT` values. Add:

```env
FACE_SERVICE_URL=http://127.0.0.1:5001
FACE_MATCH_THRESHOLD=0.40
FACE_ENCRYPTION_KEY=PASTE_GENERATED_KEY_HERE
```

Generate the encryption key from the backend directory:

```cmd
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copy the generated output into `FACE_ENCRYPTION_KEY`. Do not share it, commit `.env`, or put it in the mobile app.

## 4. Install and prepare Python face service

Check Python:

```cmd
python --version
```

Python 3.10 or 3.11 is recommended for this pinned OpenCV setup.

From the SAI project root:

```cmd
cd backend\face-service
python -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
python download_models.py
```

## 5. Run two backend processes

Terminal 1 — local face service:

```cmd
cd C:\Users\Rashm\Downloads\SAI\backend\face-service
.venv\Scripts\activate
python app.py
```

It should listen only on `127.0.0.1:5001`.

Terminal 2 — existing SAI API:

```cmd
cd C:\Users\Rashm\Downloads\SAI\backend
npm start
```

The API should connect to MongoDB and listen on its configured port (currently 8082).

## 6. Test

In a browser on the same computer, open:

`http://127.0.0.1:5001/health`

Expected response:

```json
{"status":"ok","service":"SAI local face service"}
```

Then test athlete registration with consent and a clear front-camera image, followed by login. Coach login should not require a face image.

## 7. Git safety

Before committing, inspect GitHub Desktop. Ensure `.env`, Python `.venv`, downloaded model files, and `node_modules` are not staged. The model files can be downloaded separately on each development machine. Commit source files, requirements, and setup instructions only.

## Model references

- OpenCV Zoo YuNet: https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet
- OpenCV Zoo SFace: https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface
- OpenCV face recognition API: https://docs.opencv.org/4.x/df/d3d/tutorial_py_face.html
