import { Heart, RotateCcw, X } from 'lucide-react';
import { birthdayConfig } from '../config/birthdayConfig';

interface BirthdayLetterModalProps {
  open: boolean;
  onClose: () => void;
  onRelight: () => void;
}

export function BirthdayLetterModal({ open, onClose, onRelight }: BirthdayLetterModalProps) {
  if (!open) return null;

  return (
    <div
      className="letter-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-letter-title"
      onClick={onClose}
    >
      <div className="letter-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="letter-close"
          onClick={onClose}
          aria-label="Close birthday letter"
        >
          <X size={18} />
        </button>

        <div className="letter-badge">
          <Heart size={13} fill="#f2ca7d" color="#f2ca7d" />
          <span>Wish Granted</span>
        </div>

        <h2 id="birthday-letter-title" className="letter-title">
          {birthdayConfig.letterTitle}
        </h2>

        <div className="letter-body">
          {birthdayConfig.letterParagraphs.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>

        <div className="letter-footer">
          <div>
            <div className="letter-signoff">{birthdayConfig.letterClosing}</div>
            <div className="letter-signature">{birthdayConfig.senderName}</div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="pill-btn" onClick={onRelight}>
              <RotateCcw size={14} />
              <span>Relight Cake</span>
            </button>
            <button type="button" className="pill-btn primary-glow" onClick={onClose}>
              <span>Admire Cake</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
