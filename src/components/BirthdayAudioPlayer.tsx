import { useEffect, useRef } from 'react';

interface BirthdayAudioPlayerProps {
  muted: boolean;
}

export function BirthdayAudioPlayer({ muted }: BirthdayAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hasStartedRef = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const tryPlay = () => {
      if (hasStartedRef.current || mutedRef.current) return;
      void audio
        .play()
        .then(() => {
          hasStartedRef.current = true;
          removeUnlockListeners();
        })
        .catch(() => {
          // Mobile browsers block autoplay until the first user gesture.
        });
    };

    const onUserGesture = () => {
      tryPlay();
    };

    const removeUnlockListeners = () => {
      window.removeEventListener('pointerdown', onUserGesture);
      window.removeEventListener('touchstart', onUserGesture);
      window.removeEventListener('keydown', onUserGesture);
    };

    window.addEventListener('pointerdown', onUserGesture, { passive: true });
    window.addEventListener('touchstart', onUserGesture, { passive: true });
    window.addEventListener('keydown', onUserGesture);

    tryPlay();

    return () => {
      removeUnlockListeners();
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.muted = muted;
    if (!muted && !hasStartedRef.current) {
      void audio
        .play()
        .then(() => {
          hasStartedRef.current = true;
        })
        .catch(() => {
          // Will unlock on next gesture
        });
    }
  }, [muted]);

  return (
    <audio
      ref={audioRef}
      src="/audio/birthday-song.m4a"
      preload="auto"
      muted={muted}
      hidden
    />
  );
}
