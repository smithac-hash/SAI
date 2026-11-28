# SAI athlete face verification (initial integration)

## What this adds
- Athlete registration captures a front-camera face image and enrolls it in a private Amazon Rekognition collection.
- Athlete login first checks email/password, then searches the enrolled collection and requires a match to that account's stored Rekognition FaceId.
- Existing athlete accounts are enrolled on their first successful password login after this feature is deployed.
- Coach registration and login are unchanged.
- The app stores only the captured image in memory for the request. MongoDB stores the Rekognition FaceId and enrollment timestamp; the biometric face template is held by Rekognition.

## Backend setup

1. From `backend`, install dependencies:

   ```bash
   npm install
   ```

2. Add these values to the backend `.env` (keep `.env` private and out of Git):

   ```env
   AWS_REGION=ap-south-1
   REKOGNITION_FACE_COLLECTION=sai-athletes
   ```

   Keep the existing `MONGODB_URI`, `JWT_SECRET`, and `PORT` values.

3. Configure AWS credentials on the computer running the backend using an IAM role or the AWS SDK credential provider chain. Do not put AWS keys in the Expo app, source code, or Git. The IAM identity needs these Rekognition actions on the selected region: `rekognition:CreateCollection`, `rekognition:IndexFaces`, `rekognition:SearchFacesByImage`, and `rekognition:DeleteFaces`.

4. Restart the backend. The collection is created automatically the first time an athlete registers.

## App setup

- `expo-camera` is already a project dependency and is configured in `app.json`.
- Rebuild the Android development client only if the installed binary does not already include the configured camera permission. For JS-only changes with camera permission already present, restart Metro and reload the app.
- The API base URL in this patch is set to the current development machine address `http://192.168.0.7:8082`. Change it to the backend computer's reachable address for each developer; do not use this local address as a team-wide production URL.

## Test sequence

1. Register a new athlete and accept the face-processing consent.
2. Capture one clear face in good light. Complete registration.
3. Log out and log in with the same face; it should match.
4. Try logging in to that account with a different person's face; the server should reject it.
5. Test coach login; it should not ask for a face scan.
6. Test an existing athlete account once; its first successful login enrolls the captured face for subsequent checks.

## Security and privacy limitations — read before relying on it

This implementation performs server-side face matching, **not liveness detection**. A photograph or replayed video may still fool a system that only compares face images. Do not describe this as spoof-proof or as a guarantee that only the account owner can perform assessments. Add a dedicated liveness flow (for example, a provider-supported Face Liveness session) before using this as strong anti-impersonation protection.

Obtain informed consent, restrict AWS IAM access, use HTTPS outside local development, define retention/deletion and account-recovery procedures, and review applicable biometric/privacy laws before deployment. The current code stores the Rekognition FaceId in MongoDB; deletion/re-enrollment controls and a liveness challenge are still follow-up work.
