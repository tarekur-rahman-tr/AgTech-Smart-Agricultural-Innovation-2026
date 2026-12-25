import { useEffect, useState } from 'react';
import { useLang } from '../i18n/LanguageContext.jsx';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

// Choose one photo, see a preview, remove it again.
// file: the chosen File (or null). onChange(file|null). onError(message) is called for a bad file.
export default function ImagePicker({ file, onChange, onError }) {
  const { t } = useLang();
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = '';           // lets the same file be chosen again later
    if (!chosen) return;
    if (!TYPES.includes(chosen.type)) return onError?.(t('det_err_type'));
    if (chosen.size > MAX_BYTES) return onError?.(t('det_err_size'));
    onError?.('');
    onChange(chosen);
  };

  return (
    <div className="img-picker">
      {preview && (
        <div className="img-thumb">
          <img src={preview} alt={t('img_preview')} />
          <button type="button" className="btn outline small" onClick={() => onChange(null)}>
            {t('img_remove')}
          </button>
        </div>
      )}
      <label className="btn outline small" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
        {file ? t('img_change') : t('img_add')}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={pick}
          style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
        />
      </label>
      <span className="muted" style={{ fontSize: 13 }}>{t('img_hint')}</span>
    </div>
  );
}
