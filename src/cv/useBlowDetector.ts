import { useCallback, useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { birthdayConfig } from '../config/birthdayConfig';
import { detectIsMobileDevice } from '../utils/deviceProfile';
import { evaluateBlowFrame, type BlowEvaluationResult } from './blowScoring';

export type CameraStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'permission-denied'
  | 'error';

export interface BlowDetectorState {
  cameraStatus: CameraStatus;
  errorMessage: string | null;
  micAssistEnabled: boolean;
  isBlowing: boolean;
  blowIntensity: number;
  cvScore: number;
  micScore: number;
  faceDetected: boolean;
  mouthPose: BlowEvaluationResult['mouthPose'];
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enableCamera: () => Promise<void>;
  disableCamera: () => void;
  toggleMicAssist: () => Promise<void>;
}

const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export function useBlowDetector(): BlowDetectorState {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const rafRef = useRef<number | null>(null);
  const smoothedScoreRef = useRef(0);
  const lastVideoTimeRef = useRef(-1);
  const lastUiSyncRef = useRef(0);
  const lastDetectMsRef = useRef(0);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [micAssistEnabled, setMicAssistEnabled] = useState(false);
  const micAssistRef = useRef(false);

  const [metrics, setMetrics] = useState<{
    isBlowing: boolean;
    blowIntensity: number;
    cvScore: number;
    micScore: number;
    faceDetected: boolean;
    mouthPose: BlowEvaluationResult['mouthPose'];
  }>({
    isBlowing: false,
    blowIntensity: 0,
    cvScore: 0,
    micScore: 0,
    faceDetected: false,
    mouthPose: 'none',
  });

  const stopMic = useCallback(() => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    freqDataRef.current = null;
    micAssistRef.current = false;
    setMicAssistEnabled(false);
  }, []);

  const disableCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    smoothedScoreRef.current = 0;
    lastVideoTimeRef.current = -1;
    setCameraStatus('idle');
    setErrorMessage(null);
    setMetrics({
      isBlowing: false,
      blowIntensity: 0,
      cvScore: 0,
      micScore: 0,
      faceDetected: false,
      mouthPose: 'none',
    });
  }, []);

  const readMicWindLevel = useCallback((): number => {
    const analyser = analyserRef.current;
    const bins = freqDataRef.current;
    if (!analyser || !bins) return 0;

    analyser.getByteFrequencyData(bins);
    // Air/wind blowing produces strong low-frequency energy across bins 1..18
    let sum = 0;
    const count = Math.min(20, bins.length);
    for (let i = 1; i < count; i++) {
      sum += bins[i];
    }
    const avg = sum / Math.max(1, count - 1);
    // Normalize roughly above quiet room floor (~22/255)
    return Math.max(0, Math.min(1, (avg - 22) / 95));
  }, []);

  const startDetectionLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    const isMobile = detectIsMobileDevice();
    const minDetectIntervalMs = isMobile ? 50 : 0;

    const tick = (nowMs: number) => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;

      if (
        video &&
        landmarker &&
        !document.hidden &&
        video.readyState >= 2 &&
        nowMs - lastDetectMsRef.current >= minDetectIntervalMs
      ) {
        if (video.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = video.currentTime;
          lastDetectMsRef.current = nowMs;
          const result = landmarker.detectForVideo(video, performance.now());
          const landmarks = result.faceLandmarks?.[0];
          const blendshapes = result.faceBlendshapes?.[0]?.categories;
          const micLevel = micAssistRef.current ? readMicWindLevel() : 0;

          const evaluation = evaluateBlowFrame({
            landmarks,
            blendshapes,
            micLevel,
            micAssistEnabled: micAssistRef.current,
          });

          // Smooth response so candles react fluidly
          const alpha = evaluation.score > smoothedScoreRef.current ? 0.42 : 0.22;
          smoothedScoreRef.current =
            smoothedScoreRef.current * (1 - alpha) + evaluation.score * alpha;

          const threshold = birthdayConfig.cv.blowThreshold;
          const isBlowingNow = smoothedScoreRef.current >= threshold;

          // Throttle React state updates to ~24Hz for smooth UI without over-rendering
          if (nowMs - lastUiSyncRef.current > 40) {
            lastUiSyncRef.current = nowMs;
            setMetrics({
              isBlowing: isBlowingNow,
              blowIntensity: smoothedScoreRef.current,
              cvScore: evaluation.cvScore,
              micScore: evaluation.micScore,
              faceDetected: Boolean(landmarks && landmarks.length > 0),
              mouthPose: evaluation.mouthPose,
            });
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [readMicWindLevel]);

  const ensureLandmarker = useCallback(async (): Promise<FaceLandmarker> => {
    if (landmarkerRef.current) return landmarkerRef.current;

    const vision = await FilesetResolver.forVisionTasks('/wasm');
    const createOpts = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: {
        modelAssetPath: FACE_LANDMARKER_MODEL_URL,
        delegate,
      },
      outputFaceBlendshapes: true,
      runningMode: 'VIDEO' as const,
      numFaces: 1,
      minFaceDetectionConfidence: 0.45,
      minFacePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    });

    try {
      landmarkerRef.current = await FaceLandmarker.createFromOptions(
        vision,
        createOpts('GPU')
      );
    } catch {
      landmarkerRef.current = await FaceLandmarker.createFromOptions(
        vision,
        createOpts('CPU')
      );
    }

    return landmarkerRef.current;
  }, []);

  const enableCamera = useCallback(async () => {
    if (cameraStatus === 'initializing' || cameraStatus === 'ready') return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('error');
      const needsHttps = typeof window !== 'undefined' && window.isSecureContext === false;
      setErrorMessage(
        needsHttps
          ? 'Camera requires HTTPS on mobile browsers. Hold the Blow button instead!'
          : 'Camera API is unavailable in this browser context.'
      );
      return;
    }

    setCameraStatus('initializing');
    setErrorMessage(null);

    const isMobile = detectIsMobileDevice();

    try {
      const [stream] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: isMobile ? 480 : 640 },
            height: { ideal: isMobile ? 360 : 480 },
          },
          audio: false,
        }),
        ensureLandmarker(),
      ]);

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraStatus('ready');
      startDetectionLoop();
    } catch (err) {
      const domName = err instanceof DOMException ? err.name : '';
      if (domName === 'NotAllowedError' || domName === 'PermissionDeniedError') {
        setCameraStatus('permission-denied');
        setErrorMessage('Camera access was declined. You can still hold Space or the Blow button!');
      } else {
        setCameraStatus('error');
        setErrorMessage('Could not start camera CV model. Check permissions or use the Blow button.');
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    }
  }, [cameraStatus, ensureLandmarker, startDetectionLoop]);

  const toggleMicAssist = useCallback(async () => {
    if (micAssistRef.current) {
      stopMic();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.6;
      source.connect(analyser);

      micStreamRef.current = stream;
      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;
      freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      micAssistRef.current = true;
      setMicAssistEnabled(true);
    } catch {
      stopMic();
    }
  }, [stopMic]);

  useEffect(() => {
    return () => {
      disableCamera();
      stopMic();
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
    };
  }, [disableCamera, stopMic]);

  return {
    cameraStatus,
    errorMessage,
    micAssistEnabled,
    isBlowing: metrics.isBlowing,
    blowIntensity: metrics.blowIntensity,
    cvScore: metrics.cvScore,
    micScore: metrics.micScore,
    faceDetected: metrics.faceDetected,
    mouthPose: metrics.mouthPose,
    videoRef,
    enableCamera,
    disableCamera,
    toggleMicAssist,
  };
}
