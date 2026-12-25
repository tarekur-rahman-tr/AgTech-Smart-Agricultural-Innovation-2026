
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts, createProduct, deleteProduct, editProduct, editProductImage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';
import OptionsMenu from '../components/OptionsMenu.jsx';
import { askAndReport } from '../components/reportHelper.js';
import { useLang } from '../i18n/LanguageContext.jsx';
import LocationSelect, { districtsOf, upazilasOf, unionsOf } from '../components/LocationSelect.jsx';

const EMPTY = {
  type: 'crop',
  title: '',
  quantity: '',
  division: '',
  district: '',
  upazila: '',
  union_name: '',
  village: '',
  price: ''
};

// The sell form starts with the seller's own address, when it matches the list
function startForm(user) {
  const form = { ...EMPTY };
  if (districtsOf(user?.division).some((d) => d.name === user?.district)) {
    form.division = user.division;
    form.district = user.district;
    if (upazilasOf(user.division, user.district).some((u) => u.name === user.upazila)) {
      form.upazila = user.upazila;
      if (unionsOf(user.division, user.district, user.upazila).some((u) => u.name === user.union_name)) {
        form.union_name = user.union_name;
      }
    }
    form.village = user.village || '';
  }
  return form;
}

// "Village, Union, Upazila, District, Division" - only the parts that are filled in
const placeLine = (p) =>
  [p.village, p.union_name, p.upazila, p.district, p.division].filter(Boolean).join(', ');

export default function Marketplace() {
  const { user } = useAuth();
  const { t } = useLang();

  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('crop');
  const [where, setWhere] = useState({ division: '', district: '', upazila: '' });
  const [maxPrice, setMaxPrice] = useState('');
  const [selling, setSelling] = useState(false);
  const [form, setForm] = useState(() => startForm(user));
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const canSell = ['farmer', 'business', 'admin'].includes(user?.role);

  const load = () => {
    // Only the parts of the place the visitor has chosen are sent
    const params = Object.fromEntries(Object.entries(where).filter(([, value]) => value));
    getProducts(params)
      .then(setProducts)
      .catch(() => setError(t('mk_err_load')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [where.division, where.district, where.upazila]);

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
    (!maxPrice || Number(p.price) <= Number(maxPrice))
  );

  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState({});
  const [newPhoto, setNewPhoto] = useState(null);

  const startEdit = (p) => {
    setDraft({
      type: p.type,
      title: p.title,
      quantity: p.quantity || '',
      division: p.division || '',
      district: p.district || '',
      upazila: p.upazila || '',
      union_name: p.union_name || '',
      village: p.village || '',
      price: p.price
    });
    setNewPhoto(null);
    setEditId(p.id);
  };

  const saveEdit = async () => {
    setError('');
    if (!draft.title?.trim() || !(Number(draft.price) > 0)) return setError(t('mk_err_fields'));
    if (!draft.division || !draft.district) return setError(t('mk_err_place'));
    try {
      await editProduct(editId, { ...draft, price: Number(draft.price) });
      if (newPhoto) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(newPhoto.type)) return setError(t('mk_err_type'));
        if (newPhoto.size > 5 * 1024 * 1024) return setError(t('mk_err_size'));
        await editProductImage(editId, newPhoto);
      }
      setEditId(null);
      setNewPhoto(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || t('opt_error'));
    }
  };

  const removeProduct = async (id) => {
    if (!window.confirm(t('own_confirm_product'))) return;
    try {
      await deleteProduct(id);
      load();
    } catch (err) {
      setError(err.response?.data?.message || t('own_error'));
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      setError(t('mk_err_type'));
      setImage(null);
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError(t('mk_err_size'));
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
      setError(t('mk_err_fields'));
      return;
    }

    if (!form.division || !form.district) {
      setError(t('mk_err_place'));
      return;
    }

    if (!image) {
      setError(t('mk_err_image'));
      return;
    }

    try {
      setError('');
      setSubmitting(true);

      await createProduct({
        ...form,
        image
      });

      setForm(startForm(user));
      setImage(null);
      setSelling(false);
      setTab(form.type);
      setLoading(true);
      load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        t('mk_err_publish')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="between">
        <h1 className="title">{t('mk_title')}</h1>

        {canSell ? (
          <button
            className="btn"
            onClick={() => {
              setSelling(!selling);
              setError('');
            }}
          >
            {selling ? t('mk_close') : t('mk_sell_now')}
          </button>
        ) : !user ? (
          <Link
            className="btn"
            to="/login"
            state={{ from: '/marketplace' }}
          >
            {t('mk_login_sell')}
          </Link>
        ) : null}
      </div>

      {selling && canSell && (
        <form className="card" onSubmit={submit} style={{ gap: 14 }}>
          <h2>{t('mk_sell_title')}</h2>

          <div className="row">
            <label>
              {t('mk_type')}
              <select
                className="input"
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value })
                }
              >
                <option value="crop">{t('mk_crop')}</option>
                <option value="equipment">{t('mk_equipment')}</option>
              </select>
            </label>

            <label>
              {t('mk_name')}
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
              {t('mk_quantity')}
              <input
                className="input"
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: e.target.value })
                }
              />
            </label>

            <p className="muted" style={{ margin: 0 }}>{t('mk_where')}</p>
            <LocationSelect value={form} onChange={setForm} depth="union" />

            <label>
              {t('mk_village')}
              <input
                className="input"
                value={form.village}
                maxLength={80}
                onChange={(e) => setForm({ ...form, village: e.target.value })}
              />
            </label>

            <label>
              {t('mk_price')}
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
              {t('mk_image')}
              <input
                className="input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                required
              />
              <small className="muted">
                {t('mk_image_hint')}
              </small>
            </label>
          </div>

          {preview && (
            <div>
              <p>{t('mk_preview')}</p>
              <img
                src={preview}
                alt={t('mk_preview')}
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
            {submitting ? t('mk_uploading') : t('mk_publish')}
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
            {t('mk_tab_crops')}
          </button>

          <button
            role="tab"
            aria-selected={tab === 'equipment'}
            className={'btn small' + (tab === 'equipment' ? '' : ' outline')}
            onClick={() => setTab('equipment')}
          >
            {t('mk_tab_equipment')}
          </button>
        </div>

        <div style={{ flex: '1 1 100%' }} aria-label={t('mk_filter_place')}>
          <LocationSelect value={where} onChange={setWhere} depth="upazila" filter />
        </div>

        <input
          className="input"
          aria-label={t('mk_max_price_label')}
          type="number"
          style={{ width: 210 }}
          placeholder={t('mk_max_price')}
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
          {t('mk_none')}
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
              <div className="ph">{t('mk_photo')}</div>
            )}

            {editId === p.id ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <select className="input" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
                  <option value="crop">{t('mk_crop')}</option>
                  <option value="equipment">{t('mk_equipment')}</option>
                </select>
                <input className="input" aria-label={t('mk_name')} placeholder={t('mk_name')} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                <input className="input" aria-label={t('mk_quantity')} placeholder={t('mk_quantity')} value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: e.target.value })} />
                <LocationSelect value={draft} onChange={setDraft} depth="union" />
                <input className="input" aria-label={t('mk_village')} placeholder={t('mk_village')} maxLength={80} value={draft.village} onChange={(e) => setDraft({ ...draft, village: e.target.value })} />
                <input className="input" type="number" min="1" aria-label={t('mk_price')} placeholder={t('mk_price')} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
                <label className="muted" style={{ fontSize: 14 }}>
                  {t('mk_new_photo')}
                  <input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setNewPhoto(e.target.files?.[0] || null)} />
                </label>
                <div className="row">
                  <button type="button" className="btn small" onClick={saveEdit}>{t('opt_save')}</button>
                  <button type="button" className="btn outline small" onClick={() => setEditId(null)}>{t('opt_cancel')}</button>
                </div>
              </div>
            ) : (
              <>
                <div className="card-top">
                  <h3>{p.title}</h3>
                  {user && p.user_id === user.id && (
                    <OptionsMenu onEdit={() => startEdit(p)} onDelete={() => removeProduct(p.id)} />
                  )}
                  {user && p.user_id !== user.id && (
                    <OptionsMenu onReport={() => askAndReport(t, 'product', p.id)} />
                  )}
                </div>
                <p className="muted">
                  {p.quantity}{p.quantity && placeLine(p) ? ' · ' : ''}{placeLine(p)}
                </p>
                <p className="price">
                  ৳ {Number(p.price).toLocaleString()}
                </p>

                {p.seller_phone ? (
                  <a className="btn outline small" href={`tel:${p.seller_phone}`}>
                    {t('mk_call')}: {p.seller_phone}
                  </a>
                ) : (
                  <span className="muted">{t('mk_no_phone')}</span>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
