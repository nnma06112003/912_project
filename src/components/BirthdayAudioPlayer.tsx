import { useEffect, useRef } from 'react';

interface BirthdayAudioPlayerProps {
  muted: boolean;
}

export function BirthdayAudioPlayer({ muted }: BirthdayAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    void audio.play().catch((error: unknown) => {
      console.error('Unable to play the birthday song', error);
    });
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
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
