
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { verifyAssessmentFace } from '../lib/api';

type Props = {
  test: string;
  onVerified: (verificationToken: string) => void;
  onCancel?: () => void;
};

export default function AssessmentFaceVerification({
  test,
  onVerified,
  onCancel,
}: Props) {
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [checking, setChecking] = useState(false);

  const captureAndVerify = async () => {
    if (!cameraRef.current || checking) return;

    setChecking(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.7,
      });

      if (!photo?.base64) {
        throw new Error('Could not capture your face. Please try again.');
      }

      const result = await verifyAssessmentFace(
        test,
        photo.base64
      );

      onVerified(result.verificationToken);
    } catch (error) {
      Alert.alert(
        'Face verification failed',
        error instanceof Error
          ? error.message
          : 'Please try again with your face clearly visible.'
      );
    } finally {
      setChecking(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={styles.message}>Checking camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Camera permission required</Text>
        <Text style={styles.message}>
          Allow camera access to verify your identity before starting this
          assessment.
        </Text>

        <Pressable style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Allow camera access</Text>
        </Pressable>

        {onCancel && (
          <Pressable style={styles.cancelButton} onPress={onCancel}>
            <Text style={styles.cancelText}>Go back</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Verify your face</Text>
      <Text style={styles.message}>
        Look directly at the camera. Make sure your face is clearly visible
        before continuing to the {test} assessment.
      </Text>

      <View style={styles.cameraFrame}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="front"
        />
      </View>

      <Pressable
        style={[styles.button, checking && styles.disabledButton]}
        onPress={captureAndVerify}
        disabled={checking}
      >
        {checking ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Verify and continue</Text>
        )}
      </Pressable>

      {onCancel && (
        <Pressable
          style={styles.cancelButton}
          onPress={onCancel}
          disabled={checking}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#FFFFFF',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    color: '#14213D',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 20,
  },
  cameraFrame: {
    height: 340,
    width: '100%',
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: '#111827',
    marginBottom: 22,
  },
  button: {
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: '#14213D',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.65,
  },
  cancelButton: {
    alignItems: 'center',
    padding: 16,
    marginTop: 8,
  },
  cancelText: {
    color: '#64748B',
    fontWeight: '700',
  },
});
