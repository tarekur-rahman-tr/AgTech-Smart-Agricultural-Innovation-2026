
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { detectDisease } from '../services/api.js';
import Loader from '../components/Loader.jsx';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const CROPS = [
  'Apple',
  'Blueberry',
  'Cherry',
  'Corn',
  'Grape',
  'Orange',
  'Peach',
  'Bell Pepper',
  'Potato',
  'Raspberry',
  'Soybean',
  'Squash',
  'Strawberry',
  'Tomato'
];

export default function AIDetection() {
  const [file, setFile] = useState(null);
  const [crop, setCrop] = useState('');
  const [preview, setPreview] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const choose = (e) => {
    const f = e.target.files[0];
    if (!f) return;

    if (!TYPES.includes(f.type)) {
      return setError('Upload JPG, PNG or WebP.');
    }

    if (f.size > 5 * 1024 * 1024) {
      return setError('Image must be smaller than 5 MB.');
    }

    setError('');
    setResult(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const detect = async () => {
    if (!crop) {
      return setError('Please select a crop first.');
    }

    if (!file) {
      return setError('Choose a leaf photo first.');
    }

    setError('');
    setLoading(true);
    setResult(null);

    try {
      const data = await detectDisease(file, crop);
      setResult(data);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
        'Detection failed. Check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const isConfident = result?.status === 'detected';

  return (
    <div className="container">
      <h1 className="title">AI Disease Detection</h1>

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
          <p><strong>Select Your Crop</strong></p>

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
            <option value="">Choose a crop</option>
            {CROPS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <div
            className="ph"
            style={{ width: '100%', maxWidth: 320, height: 220 }}
          >
            {preview
              ? <img src={preview} alt="Selected leaf" />
              : 'Leaf photo preview'}
          </div>

          <p className="muted">
            Upload a clear photo of the affected leaf.
          </p>

          <label className="btn outline" style={{ cursor: 'pointer' }}>
            Choose photo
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

          <button
            className="btn"
            onClick={detect}
            disabled={loading}
          >
            {loading ? 'Detecting…' : 'Detect Disease'}
          </button>
        </div>

        <div className="card" style={{ gap: 14 }}>
          <p className="muted">Result</p>

          {loading && <Loader />}

          {!loading && !result && (
            <p className="muted">
              Your diagnosis will appear here.
            </p>
          )}

          {result && (
            <>
              <h2 style={{ fontSize: 28, color: 'var(--g9)' }}>
                {isConfident
                  ? result.disease
                  : 'Not Sure — Low Confidence'}
              </h2>

              <p><strong>Selected Crop:</strong> {result.crop}</p>

              <p style={{ fontSize: 20 }}>
                Confidence: {result.confidence}%
              </p>

              <p className="muted">{result.message}</p>

              {result.predictions?.length > 0 && (
                <>
                  <h3>Top Predictions</h3>

                  {result.predictions.map((item, index) => (
                    <div
                      key={`${item.label}-${index}`}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        background: 'var(--surface, #f3f6f1)'
                      }}
                    >
                      <strong>{index + 1}. {item.label}</strong>
                      <p className="muted">
                        Confidence: {item.confidence}%
                      </p>
                    </div>
                  ))}
                </>
              )}

              {isConfident ? (
                <>
                  <h3>Treatment</h3>
                  <p className="muted">
                    No verified treatment information is available yet.
                    Consult an agricultural expert before applying treatment.
                  </p>
                </>
              ) : (
                <p className="muted">
                  No treatment recommendation is provided because
                  the prediction is uncertain.
                </p>
              )}

              <Link
                className="btn outline"
                to="/ask-expert"
                style={{ alignSelf: 'flex-start' }}
              >
                Ask an agronomist
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
