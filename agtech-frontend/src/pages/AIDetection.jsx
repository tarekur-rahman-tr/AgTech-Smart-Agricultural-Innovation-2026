
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { detectDisease, getDetectionHistory, getDetectionStatus } from '../services/api.js';
import Loader from '../components/Loader.jsx';
import CameraCapture from '../components/CameraCapture.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Crops the AI can check. The first ones are the most important in Bangladesh.
const CROPS = [
  { value: 'Rice', bn: 'ধান' },
  { value: 'Wheat', bn: 'গম' },
  { value: 'Tomato', bn: 'টমেটো' },
  { value: 'Potato', bn: 'আলু' },
  { value: 'Corn', bn: 'ভুট্টা' },
  { value: 'Soybean', bn: 'সয়াবিন' },
  { value: 'Bell Pepper', bn: 'ক্যাপসিকাম' },
  { value: 'Apple', bn: 'আপেল' },
  { value: 'Blueberry', bn: 'ব্লুবেরি' },
  { value: 'Cherry', bn: 'চেরি' },
  { value: 'Grape', bn: 'আঙুর' },
  { value: 'Orange', bn: 'কমলা' },
  { value: 'Peach', bn: 'পীচ' },
  { value: 'Raspberry', bn: 'র‍্যাস্পবেরি' },
  { value: 'Squash', bn: 'স্কোয়াশ' },
  { value: 'Strawberry', bn: 'স্ট্রবেরি' },
];

// "Rice___Leaf_Blast" -> "Rice - Leaf Blast"
const niceLabel = (label) =>
  String(label || '').replace(/___/g, ' - ').replace(/_/g, ' ').trim();

export default function AIDetection() {
  const { t } = useLang();
  const [history, setHistory] = useState([]);
  const loadHistory = () => getDetectionHistory().then(setHistory).catch(() => {});
  const [aiStatus, setAiStatus] = useState(null);
  useEffect(() => {
    loadHistory();
    getDetectionStatus().then(setAiStatus).catch(() => setAiStatus({ online: false }));
  }, []);
  const [file, setFile] = useState(null);
  const [crop, setCrop] = useState('');
  const [preview, setPreview] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const phoneCamera = useRef(null);

  // Used for a photo from the gallery, from the live camera, or from the phone's camera app
  const acceptFile = (f) => {
    if (!f) return;

    if (!TYPES.includes(f.type)) {
      return setError(t('det_err_type'));
    }

    if (f.size > 5 * 1024 * 1024) {
      return setError(t('det_err_size'));
    }

    setError('');
    setResult(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  // Free the old preview picture whenever it is replaced or the page closes
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const choose = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    acceptFile(f);
  };

  // Live camera when the browser allows it, otherwise the phone's own camera app
  const takePhoto = () => {
    if (navigator.mediaDevices?.getUserMedia) setCameraOpen(true);
    else phoneCamera.current?.click();
  };

  const detect = async () => {
    if (!crop) {
      return setError(t('det_err_crop'));
    }

    if (!file) {
      return setError(t('det_err_photo'));
    }

    setError('');
    setLoading(true);
    setResult(null);

    try {
      const data = await detectDisease(file, crop);
      setResult(data);
      loadHistory();
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
        t('det_err_failed')
      );
    } finally {
      setLoading(false);
    }
  };

  const isConfident = result?.status === 'detected';

  return (
    <div className="container">
      <h1 className="title">{t('det_title')}</h1>

      {aiStatus && !aiStatus.online && (
        <div className="alert" role="alert">{t('det_offline')}</div>
      )}
      {aiStatus?.online && !aiStatus.modelsReady && (
        <div className="alert" role="alert">{t('det_partial')}</div>
      )}

      {error && <div className="alert" role="alert">{error}</div>}

      <div
        className="grid"
        style={{
          gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))'
        }}
      >
        <div
          className="card"
          style={{
            alignItems: 'center',
            border: '2px dashed #7E977B',
            textAlign: 'center',
            gap: 16
          }}
        >
          <p><strong>{t('det_select_crop')}</strong></p>

          <select
            value={crop}
            onChange={(e) => {
              setCrop(e.target.value);
              setResult(null);
              setError('');
            }}
            className="input"
            style={{ width: '100%', padding: 12 }}
          >
            <option value="">{t('det_choose_crop')}</option>
            {CROPS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.value} / {item.bn}
              </option>
            ))}
          </select>

          <div
            className="ph"
            style={{ width: '100%', maxWidth: 320, height: 220 }}
          >
            {preview
              ? <img src={preview} alt="Selected leaf" />
              : t('det_preview')}
          </div>

          <p className="muted">
            {t('det_upload_hint')}
          </p>

          <label className="btn outline" style={{ cursor: 'pointer' }}>
            {t('det_choose_photo')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={choose}
              style={{
                position: 'absolute',
                opacity: 0,
                width: 1,
                height: 1
              }}
            />
          </label>

          <button type="button" className="btn outline" onClick={takePhoto}>
            {t('cam_take')}
          </button>
          <input
            ref={phoneCamera}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={choose}
            style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
            aria-hidden="true"
            tabIndex={-1}
          />

          <button
            className="btn"
            onClick={detect}
            disabled={loading}
          >
            {loading ? t('det_btn_busy') : t('det_btn')}
          </button>
        </div>

        <div className="card" style={{ gap: 14 }}>
          <p className="muted">{t('det_result')}</p>

          {loading && <Loader />}
          {loading && <p className="muted">{t('det_loading_note')}</p>}

          {!loading && !result && (
            <p className="muted">
              {t('det_placeholder')}
            </p>
          )}

          {result && (
            <>
              <h2 style={{ fontSize: 28, color: 'var(--g9)' }}>
                {isConfident
                  ? niceLabel(result.disease)
                  : t('det_not_sure')}
              </h2>

              <p><strong>{t('det_selected_crop')}</strong> {result.crop}</p>

              <p style={{ fontSize: 20 }}>
                {t('det_confidence')} {result.confidence}%
              </p>

              <p className="muted">{result.message}</p>

              {result.predictions?.length > 0 && (
                <>
                  <h3>{t('det_top')}</h3>

                  {result.predictions.map((item, index) => (
                    <div
                      key={`${item.label}-${index}`}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        background: 'var(--surface, #f3f6f1)'
                      }}
                    >
                      <strong>{index + 1}. {niceLabel(item.label)}</strong>
                      <p className="muted">
                        {t('det_confidence')} {item.confidence}%
                      </p>
                    </div>
                  ))}
                </>
              )}

              {isConfident ? (
                <>
                  <h3>{t('det_treatment')}</h3>
                  <p className="muted">{t('det_no_treatment')}</p>
                </>
              ) : (
                <p className="muted">{t('det_uncertain')}</p>
              )}

              <Link
                className="btn outline"
                to="/ask-expert"
                style={{ alignSelf: 'flex-start' }}
              >
                {t('det_ask')}
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h3>{t('hist_title')}</h3>
        {history.length === 0 && <p className="muted">{t('hist_none')}</p>}
        {history.map((h) => (
          <p key={h.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span>
              <strong>{h.crop}</strong> — {h.disease ? niceLabel(h.disease) : t('hist_unsure')}
            </span>
            <span className="muted">
              {h.confidence}% · {String(h.created_at).slice(0, 10)}
            </span>
          </p>
        ))}
      </div>

      {cameraOpen && (
        <CameraCapture
          onCapture={(f) => { setCameraOpen(false); acceptFile(f); }}
          onClose={() => setCameraOpen(false)}
          onUsePhoneCamera={() => { setCameraOpen(false); phoneCamera.current?.click(); }}
        />
      )}
    </div>
  );
}
