import { Camera, CameraOff, Loader2, Sparkles, X } from 'lucide-react';
import type { BlowDetectorState } from '../cv/useBlowDetector';

interface WebcamPipProps {
  detector: BlowDetectorState;
}

export function WebcamPip({ detector }: WebcamPipProps) {
  const {
    cameraStatus,
    errorMessage,
    isBlowing,
    faceDetected,
    mouthPose,
    videoRef,
    enableCamera,
    disableCamera,
  } = detector;

  let statusLabel = 'Camera off';
  let dotClass = 'status-dot';

  if (cameraStatus === 'ready') {
    if (isBlowing) {
      statusLabel = 'Blowing!';
      dotClass = 'status-dot blowing';
    } else if (mouthPose === 'pursed') {
      statusLabel = 'Keep blowing...';
      dotClass = 'status-dot blowing';
    } else if (faceDetected) {
      statusLabel = 'Purse lips & blow';
      dotClass = 'status-dot ready';
    } else {
      statusLabel = 'Looking for face';
      dotClass = 'status-dot';
    }
  }

  const isErrorState = cameraStatus === 'permission-denied' || cameraStatus === 'error';

  return (
    <div
      className={`pip-wrapper ${cameraStatus === 'idle' ? 'pip-idle' : ''} ${
        isErrorState ? 'pip-error' : ''
      } ${isBlowing && cameraStatus === 'ready' ? 'blowing-active' : ''}`}
    >
      <div className="pip-video-box">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="pip-video"
          style={{ display: cameraStatus === 'ready' ? 'block' : 'none' }}
        />

        {cameraStatus === 'idle' && (
          <div className="pip-placeholder">
            <Camera size={22} color="#f7b8c6" />
            <span>Enable webcam to blow out candles with CV</span>
            <button
              type="button"
              className="pill-btn primary-glow"
              style={{ padding: '6px 12px', fontSize: '11.5px' }}
              onClick={() => void enableCamera()}
            >
              Start Camera
            </button>
          </div>
        )}

        {cameraStatus === 'initializing' && (
          <div className="pip-placeholder">
            <Loader2 size={22} color="#f2ca7d" className="spin-icon" />
            <span>Loading Face Vision...</span>
          </div>
        )}

        {(cameraStatus === 'permission-denied' || cameraStatus === 'error') && (
          <div className="pip-placeholder">
            <button
              type="button"
              className="pip-dismiss-btn"
              onClick={disableCamera}
              aria-label="Dismiss camera message"
            >
              <X size={12} />
            </button>
            <CameraOff size={20} color="#f7b8c6" />
            <span style={{ fontSize: '11px', lineHeight: 1.35 }}>
              {errorMessage ?? 'Camera unavailable'}
            </span>
            <button
              type="button"
              className="pill-btn"
              style={{ padding: '5px 10px', fontSize: '11px' }}
              onClick={() => void enableCamera()}
            >
              Retry
            </button>
          </div>
        )}

        {cameraStatus === 'ready' && (
          <div className="pip-overlay-badge">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className={dotClass} />
              <span>{statusLabel}</span>
            </span>
            <button
              type="button"
              title="Turn off camera"
              onClick={disableCamera}
              style={{ opacity: 0.78, display: 'inline-flex', alignItems: 'center' }}
            >
              <Sparkles size={12} color={isBlowing ? '#f2ca7d' : '#f7b8c6'} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
