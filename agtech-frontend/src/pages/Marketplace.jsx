
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts, createProduct, districts } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';

const EMPTY = {
  type: 'crop',
  title: '',
  quantity: '',
  district: districts[0],
  price: ''
};

export default function Marketplace() {
  const { user } = useAuth();

  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('crop');
  const [district, setDistrict] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selling, setSelling] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const canSell = ['farmer', 'business', 'admin'].includes(user?.role);

  const load = () => {
    getProducts()
      .then(setProducts)
      .catch(() => setError('Could not load products. Try again.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  // Create and clean up image preview
  useEffect(() => {
    if (!image) {
      setPreview('');
      return;
    }

    const imageUrl = URL.createObjectURL(image);
    setPreview(imageUrl);

    return () => URL.revokeObjectURL(imageUrl);
  }, [image]);

  const shown = products.filter((p) =>
    p.type === tab &&
    (!district || p.district.toLowerCase().includes(district.toLowerCase())) &&
    (!maxPrice || Number(p.price) <= Number(maxPrice))
  );

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      setError('Only JPG, PNG or WebP images are allowed.');
      setImage(null);
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.');
      setImage(null);
      e.target.value = '';
      return;
    }

    setError('');
    setImage(file);
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!form.title.trim() || !form.price || Number(form.price) <= 0) {
      setError('Enter a title and a price greater than 0.');
      return;
    }

    if (!image) {
      setError('Please select a product image.');
      return;
    }

    try {
      setError('');
      setSubmitting(true);

      await createProduct({
        ...form,
        image
      });

      setForm(EMPTY);
      setImage(null);
      setSelling(false);
      setTab(form.type);
      setLoading(true);
      load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Could not publish product. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="between">
        <h1 className="title">Marketplace</h1>

        {canSell ? (
          <button
            className="btn"
            onClick={() => {
              setSelling(!selling);
              setError('');
            }}
          >
            {selling ? 'Close' : 'Sell Now'}
          </button>
        ) : !user ? (
          <Link
            className="btn"
            to="/login"
            state={{ from: '/marketplace' }}
          >
            Login to sell
          </Link>
        ) : null}
      </div>

      {selling && canSell && (
        <form className="card" onSubmit={submit} style={{ gap: 14 }}>
          <h2>Sell a product</h2>

          <div className="row">
            <label>
              Type
              <select
                className="input"
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value })
                }
              >
                <option value="crop">Crop</option>
                <option value="equipment">Equipment</option>
              </select>
            </label>

            <label>
              Title
              <input
                className="input"
                value={form.title}
                onChange={(e) =>
                  setForm({ ...form, title: e.target.value })
                }
                required
              />
            </label>

            <label>
              Quantity or condition
              <input
                className="input"
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: e.target.value })
                }
              />
            </label>

            <label>
              District
              <select
                className="input"
                value={form.district}
                onChange={(e) =>
                  setForm({ ...form, district: e.target.value })
                }
              >
                {districts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>

            <label>
              Price (৳)
              <input
                className="input"
                type="number"
                min="1"
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: e.target.value })
                }
                required
              />
            </label>

            <label>
              Product Image
              <input
                className="input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                required
              />
              <small className="muted">
                JPG, PNG or WebP · Maximum 5 MB
              </small>
            </label>
          </div>

          {preview && (
            <div>
              <p>Image Preview</p>
              <img
                src={preview}
                alt="Product preview"
                style={{
                  width: '220px',
                  height: '160px',
                  objectFit: 'cover',
                  borderRadius: '12px'
                }}
              />
            </div>
          )}

          <button
            className="btn"
            type="submit"
            disabled={submitting}
            style={{ alignSelf: 'flex-start' }}
          >
            {submitting ? 'Uploading...' : 'Publish listing'}
          </button>
        </form>
      )}

      <div className="row">
        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'crop'}
            className={'btn small' + (tab === 'crop' ? '' : ' outline')}
            onClick={() => setTab('crop')}
          >
            Crops
          </button>

          <button
            role="tab"
            aria-selected={tab === 'equipment'}
            className={'btn small' + (tab === 'equipment' ? '' : ' outline')}
            onClick={() => setTab('equipment')}
          >
            Equipment
          </button>
        </div>

        <input
          className="input"
          aria-label="Filter by district"
          style={{ width: 210 }}
          placeholder="District"
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
        />

        <input
          className="input"
          aria-label="Maximum price"
          type="number"
          style={{ width: 210 }}
          placeholder="Max price (৳)"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
        />
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      {loading && <Loader />}

      {!loading && shown.length === 0 && (
        <p className="muted">
          No products match. Change the filters or list your own.
        </p>
      )}

      <div className="grid">
        {shown.map((p) => (
          <div className="card" key={p.id}>
            {p.image_url ? (
              <img
                src={p.image_url}
                alt={p.title}
                loading="lazy"
                style={{
                  width: '100%',
                  height: '190px',
                  objectFit: 'cover',
                  borderRadius: '10px'
                }}
              />
            ) : (
              <div className="ph">Photo</div>
            )}

            <h3>{p.title}</h3>
            <p className="muted">
              {p.quantity} · {p.district}
            </p>
            <p className="price">
              ৳ {Number(p.price).toLocaleString()}
            </p>

            <button className="btn outline small">
              Contact seller
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
