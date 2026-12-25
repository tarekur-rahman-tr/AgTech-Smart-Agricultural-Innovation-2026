import { useEffect, useRef, useState } from 'react';
import { useLang } from '../i18n/LanguageContext.jsx';

// A pop-up with the live camera. The user takes a photo, can retake it, then uses it.
// onCapture(file) gets a JPEG File. onUsePhoneCamera() is offered when the live camera cannot start.
export default function CameraCapture({ onCapture, onClose, onUsePhoneCamera }) {
  const { t } = useLang();
  const video = useRef(null);
  const stream = useRef(null);
  const [status, setStatus] = useState('starting');   // starting | live | error
  const [problem, setProblem] = useState('');
  const [shot, setShot] = useState(null);              // { file, url } after capturing

  useEffect(() => {
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setProblem(t('cam_unsupported'));
        return setStatus('error');
      }
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },   // the back camera on phones
          audio: false
        });
        if (cancelled) return media.getTracks().forEach((track) => track.stop());
        stream.current = media;
        if (video.current) video.current.srcObject = media;
        setStatus('live');
      } catch (error) {
        if (cancelled) return;
        const name = error?.name;
        setProblem(
          name === 'NotAllowedError' || name === 'SecurityError' ? t('cam_denied')
            : name === 'NotFoundError' || name === 'OverconstrainedError' ? t('cam_none')
              : t('cam_error')
        );
        setStatus('error');
      }
    }

    start();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);

    return () => {
      cancelled = true;
      document.removeEventListener('keydown', onKey);
      stream.current?.getTracks().forEach((track) => track.stop());   // turn the camera light off
    };
  }, []);

  // Free the preview picture when it is replaced or the pop-up closes
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  const capture = () => {
    const el = video.current;
    if (!el?.videoWidth) return;
    const scale = Math.min(1, 1600 / el.videoWidth);      // keep the file small
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(el.videoWidth * scale);
    canvas.height = Math.round(el.videoHeight * scale);
    canvas.getContext('2d').drawImage(el, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
      setShot({ file, url: URL.createObjectURL(blob) });
    }, 'image/jpeg', 0.9);
  };

  return (
    <div className="cam-backdrop" role="dialog" aria-modal="true" aria-label={t('cam_title')}>
      <div className="cam-box">
        <h3>{t('cam_title')}</h3>

        {/* The video stays in the page so the camera can attach to it */}
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          style={{ display: status === 'live' && !shot ? 'block' : 'none' }}
        />
        {shot && <img src={shot.url} alt={t('img_preview')} />}
        {status === 'starting' && <p className="muted">{t('cam_starting')}</p>}
        {status === 'error' && <div className="alert" role="alert">{problem}</div>}

        <div className="row">
          {status === 'live' && !shot && (
            <button type="button" className="btn" onClick={capture}>{t('cam_capture')}</button>
          )}
          {shot && (
            <>
              <button type="button" className="btn" onClick={() => onCapture(shot.file)}>{t('cam_use')}</button>
              <button type="button" className="btn outline" onClick={() => setShot(null)}>{t('cam_retake')}</button>
            </>
          )}
          {status === 'error' && onUsePhoneCamera && (
            <button type="button" className="btn" onClick={onUsePhoneCamera}>{t('cam_phone')}</button>
          )}
          <button type="button" className="btn outline" onClick={onClose}>{t('cam_close')}</button>
        </div>
      </div>
    </div>
  );
}
