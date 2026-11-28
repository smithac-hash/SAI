
import React, { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AccountRole, apiRequest, AuthUser, saveAuth } from '../lib/api';

type AccountMode = 'login' | 'register' | 'enroll';

type AuthResponse = {
  token: string;
  user: AuthUser;
};

type EnrollmentResponse = {
  message: string;
};

export default function AccountScreen() {
  const [role, setRole] = useState<AccountRole>('athlete');
  const [mode, setMode] = useState<AccountMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [weight, setWeight] = useState('');
  const [organization, setOrganization] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [loading, setLoading] = useState(false);
  const [faceImage, setFaceImage] = useState<string | null>(null);
  const [faceConsent, setFaceConsent] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const cameraRef = useRef<CameraView>(null);

  const changeMode = (nextMode: AccountMode) => {
    setMode(nextMode);
    setFaceImage(null);
    setFaceConsent(false);
    setCameraOpen(false);
  };

  const changeRole = (nextRole: AccountRole) => {
    setRole(nextRole);
    setFaceImage(null);
    setFaceConsent(false);
    setCameraOpen(false);

    if (nextRole === 'coach' && mode === 'enroll') {
      setMode('login');
    }
  };

  const openFaceCamera = async () => {
    if (!cameraPermission?.granted) {
      const permission = await requestCameraPermission();

      if (!permission.granted) {
        Alert.alert(
          'Camera permission needed',
          'Allow camera access to enroll or verify your face.'
        );
        return;
      }
    }

    setCameraOpen(true);
  };

  // Capture the processed image, including its corrected orientation.
  const captureFace = async () => {
    try {
      const picture = await cameraRef.current?.takePictureAsync({
        base64: true,
        quality: 0.8,
        skipProcessing: false,
      });

      if (!picture?.base64) {
        throw new Error('Could not capture the photo. Please try again.');
      }

      setFaceImage(picture.base64);
      setCameraOpen(false);
    } catch (error) {
      Alert.alert(
        'Camera error',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  };

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing details', 'Enter your email and password.');
      return;
    }

    if (mode === 'register' && !name.trim()) {
      Alert.alert('Missing details', 'Enter your full name.');
      return;
    }

    if (mode === 'register' && password.length < 8) {
      Alert.alert('Weak password', 'Use at least 8 characters.');
      return;
    }

    if (role === 'athlete' && !faceConsent) {
      Alert.alert(
        'Consent required',
        'Please review and accept face verification to continue.'
      );
      return;
    }

    if (role === 'athlete' && !faceImage) {
      Alert.alert(
        'Face photo required',
        'Capture your face before continuing.'
      );
      return;
    }

    const body: Record<string, unknown> = {
      email: email.trim().toLowerCase(),
      password,
    };

    if (role === 'athlete' && faceImage) {
      body.faceImage = faceImage;
    }

    if (mode === 'register') {
      body.name = name.trim();
      body.role = role;

      if (role === 'athlete') {
        if (!age.trim() || !gender.trim() || !weight.trim()) {
          Alert.alert(
            'Missing details',
            'Enter your age, gender and weight.'
          );
          return;
        }

        body.age = Number(age);
        body.gender = gender.trim();
        body.weight = Number(weight);
      } else {
        body.organization = organization.trim();
        body.specialization = specialization.trim();
      }
    }

    setLoading(true);

    try {
      // Enroll a face for an existing athlete account.
      if (mode === 'enroll') {
        await apiRequest<EnrollmentResponse>(
          '/api/auth/enroll-face',
          {
            method: 'POST',
            body,
            authenticated: false,
          }
        );

        setFaceImage(null);
        setFaceConsent(false);
        setMode('login');

        Alert.alert(
          'Face enrollment successful',
          'Your face has been enrolled. You can now log in using your email, password and face photo.'
        );

        return;
      }

      // Existing registration and login flows.
      const result = await apiRequest<AuthResponse>(
        mode === 'register'
          ? '/api/auth/register'
          : '/api/auth/login',
        {
          method: 'POST',
          body,
          authenticated: false,
        }
      );

      await saveAuth(result.token, result.user);

      if (result.user.role === 'coach') {
        router.replace('/coach/dashboard' as any);
      } else {
        router.replace('/athlete/dashboard' as any);
      }
    } catch (error) {
      Alert.alert(
        mode === 'enroll' ? 'Face enrollment error' : 'Account error',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const submitLabel =
    mode === 'login'
      ? 'Login'
      : mode === 'register'
        ? 'Create account'
        : 'Enroll face';

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.container}>
            <Text style={styles.logo}>SAI</Text>
            <Text style={styles.title}>Welcome to SAI</Text>
            <Text style={styles.subtitle}>
              Sign in or create your account
            </Text>

            <Text style={styles.label}>I am a</Text>

            <View style={styles.segment}>
              <Pressable
                onPress={() => changeRole('athlete')}
                style={[
                  styles.segmentButton,
                  role === 'athlete' && styles.segmentActive,
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    role === 'athlete' && styles.segmentTextActive,
                  ]}
                >
                  Athlete
                </Text>
              </Pressable>

              <Pressable
                onPress={() => changeRole('coach')}
                style={[
                  styles.segmentButton,
                  role === 'coach' && styles.segmentActive,
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    role === 'coach' && styles.segmentTextActive,
                  ]}
                >
                  Coach
                </Text>
              </Pressable>
            </View>

            <View style={styles.modeRow}>
              <Pressable onPress={() => changeMode('login')}>
                <Text
                  style={[
                    styles.modeText,
                    mode === 'login' && styles.modeSelected,
                  ]}
                >
                  Login
                </Text>
              </Pressable>

              <Text style={styles.modeDivider}>|</Text>

              <Pressable onPress={() => changeMode('register')}>
                <Text
                  style={[
                    styles.modeText,
                    mode === 'register' && styles.modeSelected,
                  ]}
                >
                  Create account
                </Text>
              </Pressable>
            </View>

            {role === 'athlete' && (
              <Pressable
                style={styles.enrollModeButton}
                onPress={() => changeMode('enroll')}
              >
                <Text
                  style={[
                    styles.enrollModeText,
                    mode === 'enroll' && styles.enrollModeTextSelected,
                  ]}
                >
                  Enroll face for an existing account
                </Text>
              </Pressable>
            )}

            {mode === 'enroll' && (
              <Text style={styles.enrollInfo}>
                Use the email and password of your existing athlete account.
                This option is only for accounts that do not yet have a face
                enrolled.
              </Text>
            )}

            {mode === 'register' && (
              <>
                <Text style={styles.label}>Full name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your name"
                  value={name}
                  onChangeText={setName}
                />
              </>
            )}

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder={
                mode === 'register'
                  ? 'At least 8 characters'
                  : 'Enter your password'
              }
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
            />

            {mode === 'register' && role === 'athlete' && (
              <>
                <Text style={styles.label}>Age</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Age"
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                />

                <Text style={styles.label}>Gender</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Gender"
                  value={gender}
                  onChangeText={setGender}
                />

                <Text style={styles.label}>Weight (kg)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Weight in kg"
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="decimal-pad"
                />
              </>
            )}

            {mode === 'register' && role === 'coach' && (
              <>
                <Text style={styles.label}>
                  Organization (optional)
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Academy / organization"
                  value={organization}
                  onChangeText={setOrganization}
                />

                <Text style={styles.label}>
                  Specialization (optional)
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Athletics, Football"
                  value={specialization}
                  onChangeText={setSpecialization}
                />
              </>
            )}

            {role === 'athlete' && (
              <View style={styles.faceSection}>
                <Text style={styles.label}>
                  {mode === 'register'
                    ? 'Face enrollment'
                    : mode === 'enroll'
                      ? 'Enroll your face'
                      : 'Face verification'}
                </Text>

                <Text style={styles.faceHint}>
                  Use the front camera. Keep only your face in the frame, look
                  directly at the camera, and use good lighting.
                </Text>

                <Pressable
                  style={styles.consentRow}
                  onPress={() => setFaceConsent((value) => !value)}
                >
                  <View
                    style={[
                      styles.consentBox,
                      faceConsent && styles.consentBoxChecked,
                    ]}
                  >
                    {faceConsent && (
                      <Text style={styles.consentTick}>✓</Text>
                    )}
                  </View>

                  <Text style={styles.consentText}>
                    I consent to SAI processing my face image for identity
                    verification. My face template is encrypted and stored in
                    SAI's backend database.
                  </Text>
                </Pressable>

                {cameraOpen ? (
                  <View style={styles.cameraFrame}>
                    <CameraView
                      ref={cameraRef}
                      style={StyleSheet.absoluteFill}
                      facing="front"
                    />

                    <Pressable
                      style={styles.captureButton}
                      onPress={captureFace}
                    >
                      <Text style={styles.captureText}>
                        Capture face
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.cancelCamera}
                      onPress={() => setCameraOpen(false)}
                    >
                      <Text style={styles.cancelCameraText}>Cancel</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={styles.faceButton}
                    onPress={openFaceCamera}
                  >
                    <Text style={styles.faceButtonText}>
                      {faceImage
                        ? 'Retake face photo'
                        : 'Open front camera'}
                    </Text>
                  </Pressable>
                )}

                {faceImage && !cameraOpen && (
                  <Text style={styles.faceSuccess}>
                    Photo captured. The server will check that exactly one
                    face is visible.
                  </Text>
                )}
              </View>
            )}

            <Pressable
              style={[
                styles.primaryButton,
                loading && { opacity: 0.7 },
              ]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryText}>{submitLabel}</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.backButton}
              onPress={() => router.replace('/')}
            >
              <Text style={styles.backText}>Back to home</Text>
            </Pressable>

            <Text style={styles.note}>
              Athlete profiles are private until the athlete chooses to be
              discoverable.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  content: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  logo: {
    fontSize: 34,
    fontWeight: '900',
    color: '#14213D',
    letterSpacing: 4,
    textAlign: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#14213D',
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
  },
  label: {
    color: '#14213D',
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 50,
    color: '#14213D',
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    padding: 4,
    borderRadius: 12,
  },
  segmentButton: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
    borderRadius: 9,
  },
  segmentActive: {
    backgroundColor: '#14213D',
  },
  segmentText: {
    color: '#475569',
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#fff',
  },
  modeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
    marginTop: 20,
    marginBottom: 12,
  },
  modeText: {
    color: '#64748B',
    fontWeight: '700',
  },
  modeSelected: {
    color: '#14213D',
    textDecorationLine: 'underline',
  },
  modeDivider: {
    color: '#94A3B8',
  },
  enrollModeButton: {
    alignItems: 'center',
    padding: 10,
    marginBottom: 8,
  },
  enrollModeText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 13,
  },
  enrollModeTextSelected: {
    color: '#14213D',
    textDecorationLine: 'underline',
  },
  enrollInfo: {
    color: '#475569',
    fontSize: 12,
    lineHeight: 18,
    backgroundColor: '#E8EEF8',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: '#14213D',
    minHeight: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  primaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  backButton: {
    alignItems: 'center',
    padding: 14,
  },
  backText: {
    color: '#475569',
    fontWeight: '600',
  },
  note: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
  },
  faceSection: {
    marginTop: 12,
  },
  faceHint: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  faceButton: {
    borderWidth: 1,
    borderColor: '#14213D',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#E8EEF8',
  },
  faceButtonText: {
    color: '#14213D',
    fontWeight: '800',
  },
  faceSuccess: {
    color: '#15803D',
    fontSize: 12,
    marginTop: 8,
    fontWeight: '700',
  },
  cameraFrame: {
    height: 300,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  captureButton: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    backgroundColor: '#14213D',
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 24,
  },
  captureText: {
    color: '#fff',
    fontWeight: '800',
  },
  cancelCamera: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#fff',
    padding: 9,
    borderRadius: 18,
  },
  cancelCameraText: {
    color: '#14213D',
    fontWeight: '700',
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  consentBox: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderColor: '#64748B',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentBoxChecked: {
    backgroundColor: '#14213D',
    borderColor: '#14213D',
  },
  consentTick: {
    color: '#fff',
    fontWeight: '900',
  },
  consentText: {
    flex: 1,
    color: '#475569',
    fontSize: 12,
    lineHeight: 18,
  },
});
