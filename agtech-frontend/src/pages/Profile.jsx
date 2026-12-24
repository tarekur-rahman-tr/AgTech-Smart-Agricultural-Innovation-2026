
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import bdLocations from '../data/bdLocations.json';
import { useLang } from '../i18n/LanguageContext.jsx';
import {
  getProfile,
  updateProfile,
  uploadProfilePhoto,
  changePassword,
  deleteAccount
} from '../services/api.js';
// Bangladesh location dropdown helpers
const getDistricts = (divisionName) => {
  return bdLocations.find(
    (division) => division.name === divisionName
  )?.districts || [];
};

const getUpazilas = (divisionName, districtName) => {
  return getDistricts(divisionName).find(
    (district) => district.name === districtName
  )?.upazilas || [];
};

const getUnions = (divisionName, districtName, upazilaName) => {
  return getUpazilas(divisionName, districtName).find(
    (upazila) => upazila.name === upazilaName
  )?.unions || [];
};

const locationLabel = (item) => {
  return `${item.name} / ${item.bn_name}`;
};

export default function Profile() {
  const { user, updateUser } = useAuth();
  const { t } = useLang();
  const roleKey = { farmer: 'reg_farmer', agronomist: 'reg_agronomist', business: 'reg_business', admin: 'nav_admin' };

  const [profile, setProfile] = useState(user || {});
  const [form, setForm] = useState({
  name: user?.name || '',
  phone: user?.phone || '',

  // Home Address
  division: user?.division || '',
  district: user?.district || '',
  upazila: user?.upazila || '',
  union_name: user?.union_name || '',
  village: user?.village || '',
  post_office: user?.post_office || '',
  postal_code: user?.postal_code || '',
  address_details: user?.address_details || '',
  latitude: user?.latitude ?? null,
  longitude: user?.longitude ?? null,

  // Farm Location
  farm_name: user?.farm_name || '',
  farm_division: user?.farm_division || '',
  farm_district: user?.farm_district || '',
  farm_upazila: user?.farm_upazila || '',
  farm_union: user?.farm_union || '',
  farm_village: user?.farm_village || '',
  farm_post_office: user?.farm_post_office || '',
  farm_postal_code: user?.farm_postal_code || '',
  farm_address_details: user?.farm_address_details || '',
  farm_latitude: user?.farm_latitude ?? null,
  farm_longitude: user?.farm_longitude ?? null,
  farm_size: user?.farm_size ?? '',
  farm_size_unit: user?.farm_size_unit || '',
  main_crops: user?.main_crops || '',
  farming_experience: user?.farming_experience ?? ''
});
  const [editing, setEditing] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(user?.image_url || '');
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: ''
  });

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getProfile()
      .then((data) => {
        if (data.user && data.user.id) {
          setProfile(data.user);
          setForm((prev) => ({
  ...prev,
  ...data.user
}));
          setPreview(data.user.image_url || '');
        }
      })
      .catch(() => {});
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError(t('det_err_type'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError(t('det_err_size'));
      return;
    }

    setPhoto(file);
    setPreview(URL.createObjectURL(file));
    setError('');
    setMessage('');
  };

  const handlePhotoUpload = async () => {
    if (!photo) return;

    try {
      setLoading(true);
      setError('');
      const result = await uploadProfilePhoto(photo);
      setPreview(result.image_url);
      setProfile((prev) => ({ ...prev, image_url: result.image_url }));
      updateUser({ image_url: result.image_url });
      setPhoto(null);
      setMessage(t('pf_photo_ok'));
    } catch (err) {
      setError(err.response?.data?.message || t('pf_photo_fail'));
    } finally {
      setLoading(false);
    }
  };
 
  
const getCurrentLocation = async (type = 'home') => {
  if (!navigator.geolocation) {
    setError(t('pf_geo_unsupported'));
    return;
  }

  setError('');
  setMessage(t('pf_getting_location'));

  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const isFarm = type === 'farm';
      const prefix = isFarm ? 'farm_' : '';

      // Save GPS coordinates first
      setForm((prev) => ({
        ...prev,
        [isFarm ? 'farm_latitude' : 'latitude']: coords.latitude,
        [isFarm ? 'farm_longitude' : 'longitude']: coords.longitude
      }));

      try {
        const params = new URLSearchParams({
          lat: String(coords.latitude),
          lon: String(coords.longitude),
          format: 'jsonv2',
          addressdetails: '1',
          'accept-language': 'en'
        });

        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?${params}`
        );

        if (!response.ok) {
          throw new Error('Address lookup failed.');
        }

        const data = await response.json();
        const address = data.address || {};

        // Match names with bdLocations.json
        const normalize = (value) =>
          String(value || '')
            .toLowerCase()
            .replace(/\b(division|district|zila|zilla|upazila|upazilla|union)\b/g, '')
            .replace(/[^a-z0-9\u0980-\u09FF]/g, '')
            .trim();

        const aliases = {
          chittagong: 'chattagram',
          chattogram: 'chattagram',
          cumilla: 'comilla'
        };

        const findMatch = (items, candidates) => {
          for (const candidate of candidates) {
            if (!candidate) continue;

            const name = aliases[normalize(candidate)] || normalize(candidate);

            const match = items.find((item) => {
              const english = aliases[normalize(item.name)] || normalize(item.name);
              const bangla = normalize(item.bn_name);

              return english === name || bangla === name;
            });

            if (match) return match;
          }

          return null;
        };

        const division = findMatch(bdLocations, [
          address.state,
          address.region
        ]);

        const districts = division?.districts || [];

        const district = findMatch(districts, [
          address.state_district,
          address.county
        ]);

        const upazilas = district?.upazilas || [];

        const upazila = findMatch(upazilas, [
          address.city_district,
          address.municipality,
          address.county
        ]);

        const unions = upazila?.unions || [];

        const union = findMatch(unions, [
          address.suburb,
          address.neighbourhood,
          address.village
        ]);

        const village =
          address.hamlet ||
          address.locality ||
          address.village ||
          '';

        const addressDetails = [
          address.house_number,
          address.road,
          address.neighbourhood
        ].filter(Boolean).join(', ');

        const updatedFields = {
          [isFarm ? 'farm_division' : 'division']:
            division?.name || '',

          [isFarm ? 'farm_district' : 'district']:
            district?.name || '',

          [isFarm ? 'farm_upazila' : 'upazila']:
            upazila?.name || '',

          [isFarm ? 'farm_union' : 'union_name']:
            union?.name || '',

          [isFarm ? 'farm_village' : 'village']: village,

          [isFarm ? 'farm_post_office' : 'post_office']:
            address.post_office || '',

          [isFarm ? 'farm_postal_code' : 'postal_code']:
            address.postcode || '',

          [isFarm ? 'farm_address_details' : 'address_details']:
            addressDetails
        };

        setForm((prev) => ({
          ...prev,
          ...updatedFields
        }));

        setMessage(t('pf_location_ok'));
      } catch (error) {
        setMessage(t('pf_gps_saved'));
      }
    },
    (err) => {
      setMessage('');

      setError(
        err.code === 1
          ? t('pf_perm_denied')
          : t('pf_loc_fail')
      );
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0
    }
  );
};

  const handleSave = async () => {
    try {
      setLoading(true);
      setError('');
      const result = await updateProfile(form);
      setProfile(result.user);
      updateUser(result.user);
      setForm((prev) => ({
  ...prev,
  ...result.user
}));
      setEditing(false);
      setMessage(t('pf_updated'));
    } catch (err) {
      setError(err.response?.data?.message || t('pf_update_fail'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setError('');
      const result = await changePassword(passwords);
      setMessage(result.message);
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setError(err.response?.data?.message || t('pf_pw_fail'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      t('pf_confirm_delete')
    );

    if (!confirmed) return;

    try {
      setLoading(true);
      await deleteAccount();
      localStorage.removeItem('token');
      window.location.href = '/login';
    } catch (err) {
      setError(err.response?.data?.message || t('pf_delete_fail'));
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 1000 }}>
      <div style={{ marginBottom: 28 }}>
        <h1 className="title">{t('pf_title')}</h1>
        <p style={{ color: '#64748b' }}>
          {t('pf_sub')}
        </p>
      </div>

      {message && (
        <div className="card" style={{ color: '#15803d', marginBottom: 16 }}>
          {message}
        </div>
      )}

      {error && (
        <div className="card" style={{ color: '#dc2626', marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card" style={{ marginBottom: 24, padding: 24 }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          flexWrap: 'wrap'
        }}>
          <img
            src={preview || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || 'User')}&background=dcfce7&color=166534`}
            alt="Profile"
            style={{
              width: 110,
              height: 110,
              borderRadius: '50%',
              objectFit: 'cover',
              border: '4px solid #dcfce7'
            }}
          />

          <div style={{ flex: 1 }}>
            <h2 style={{ margin: '0 0 6px' }}>{profile.name || t('pf_user')}</h2>
            <p style={{ margin: '0 0 6px', color: '#64748b' }}>
              {profile.email}
            </p>
            <span style={{
              display: 'inline-block',
              padding: '5px 12px',
              borderRadius: 20,
              background: '#dcfce7',
              color: '#166534',
              textTransform: 'capitalize',
              fontSize: 13
            }}>
              {roleKey[profile.role] ? t(roleKey[profile.role]) : (profile.role || t('pf_user'))}
            </span>
          </div>

          <div>
            <label className="btn" style={{
              display: 'inline-block',
              cursor: 'pointer'
            }}>
              {t('pf_choose_photo')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoChange}
                hidden
              />
            </label>

            {photo && (
              <button
                className="btn"
                onClick={handlePhotoUpload}
                disabled={loading}
                style={{ marginLeft: 8 }}
              >
                {t('pf_upload')}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 24, marginBottom: 24 }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12
        }}>
          <h2>{t('pf_personal')}</h2>
          <button
            className="btn"
            onClick={() => {
              setEditing(!editing);
              setMessage('');
              setError('');
            }}
          >
            {editing ? t('pf_cancel') : t('pf_edit')}
          </button>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 18,
          marginTop: 20
        }}>
          <div>
            <strong>{t('pf_full_name')}</strong>
            {editing ? (
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            ) : <p>{profile.name || 'Not set'}</p>}
          </div>

          <div>
            <strong>{t('pf_email')}</strong>
            <p>{profile.email || 'Not set'}</p>
          </div>

          <div>
            <strong>{t('pf_phone')}</strong>
            {editing ? (
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            ) : <p>{profile.phone || 'Not set'}</p>}
          </div>

          <div>
            <strong>{t('pf_district')}</strong>
            {editing ? (
              <input
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
              />
            ) : <p>{profile.district || 'Not set'}</p>}
          </div>

          <div>
            <strong>{t('pf_role')}</strong>
            <p style={{ textTransform: 'capitalize' }}>
              {roleKey[profile.role] ? t(roleKey[profile.role]) : (profile.role || t('pf_notset'))}
            </p>
          </div>
            <div style={{ gridColumn: '1 / -1', marginTop: 20 }}>
  
  <h3>{t('pf_home')}</h3>

  {editing ? (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: 16
    }}>
      <div>
        <strong>{t('pf_division')}</strong>
        <select
          value={form.division}
          onChange={(e) => setForm({
            ...form,
            division: e.target.value,
            district: '',
            upazila: '',
            union_name: ''
          })}
        >
          <option value="">{t('pf_select_division')}</option>
          {bdLocations.map((division) => (
            <option key={division.id} value={division.name}>
              {locationLabel(division)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <strong>{t('pf_district')}</strong>
        <select
          value={form.district}
          disabled={!form.division}
          onChange={(e) => setForm({
            ...form,
            district: e.target.value,
            upazila: '',
            union_name: ''
          })}
        >
          <option value="">{t('pf_select_district')}</option>
          {getDistricts(form.division).map((district) => (
            <option key={district.id} value={district.name}>
              {locationLabel(district)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <strong>{t('pf_upazila')}</strong>
        <select
          value={form.upazila}
          disabled={!form.district}
          onChange={(e) => setForm({
            ...form,
            upazila: e.target.value,
            union_name: ''
          })}
        >
          <option value="">{t('pf_select_upazila')}</option>
          {getUpazilas(form.division, form.district).map((upazila) => (
            <option key={upazila.id} value={upazila.name}>
              {locationLabel(upazila)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <strong>{t('pf_union')}</strong>
        <select
          value={form.union_name}
          disabled={!form.upazila}
          onChange={(e) => setForm({
            ...form,
            union_name: e.target.value
          })}
        >
          <option value="">{t('pf_select_union')}</option>
          {getUnions(form.division, form.district, form.upazila).map((union) => (
            <option key={union.id} value={union.name}>
              {locationLabel(union)}
            </option>
          ))}
        </select>
      </div>

      {[
        ['pf_village', 'village'],
        ['pf_post_office', 'post_office'],
        ['pf_postal_code', 'postal_code'],
        ['pf_address_edit', 'address_details']
      ].map(([label, field]) => (
        <div key={field}>
          <strong>{t(label)}</strong>
          <input
            value={form[field] || ''}
            onChange={(e) => setForm({
              ...form,
              [field]: e.target.value
            })}
            placeholder={t(label)}
          />
        </div>
      ))}
      <div style={{ gridColumn: '1 / -1' }}>
  <button
    type="button"
    className="btn"
    onClick={() => getCurrentLocation('home')}
  >
    {t('pf_use_location')}
  </button>

  {form.latitude != null && form.longitude != null && (
    <p>
      {t('pf_latitude')} {form.latitude}
      <br />
      {t('pf_longitude')} {form.longitude}
    </p>
  )}
      </div>
    </div>
  ) : (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: 16
    }}>
      {[
        ['pf_division', profile.division],
        ['pf_district', profile.district],
        ['pf_upazila', profile.upazila],
        ['pf_union', profile.union_name],
        ['pf_village', profile.village],
        ['pf_post_office', profile.post_office],
        ['pf_postal_code', profile.postal_code],
        ['pf_address_details', profile.address_details]
      ].map(([label, value]) => (
        <div key={label}>
          <strong>{t(label)}</strong>
          <p>{value || t('pf_notset')}</p>
        </div>
      ))}
    </div>
  )}
</div>
    {profile.role === 'farmer' && (
  <div style={{ gridColumn: '1 / -1', marginTop: 28 }}>
    <h3>{t('pf_farm_info')}</h3>

    {editing ? (
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 16
      }}>
        <div>
          <strong>{t('pf_farm_name')}</strong>
          <input
            value={form.farm_name}
            onChange={(e) => setForm({
              ...form,
              farm_name: e.target.value
            })}
            placeholder={t('pf_enter_farm_name')}
          />
        </div>

        <div>
          <strong>{t('pf_farm_division')}</strong>
          <select
            value={form.farm_division}
            onChange={(e) => setForm({
              ...form,
              farm_division: e.target.value,
              farm_district: '',
              farm_upazila: '',
              farm_union: ''
            })}
          >
            <option value="">{t('pf_select_division')}</option>
            {bdLocations.map((division) => (
              <option key={division.id} value={division.name}>
                {locationLabel(division)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <strong>{t('pf_farm_district')}</strong>
          <select
            value={form.farm_district}
            disabled={!form.farm_division}
            onChange={(e) => setForm({
              ...form,
              farm_district: e.target.value,
              farm_upazila: '',
              farm_union: ''
            })}
          >
            <option value="">{t('pf_select_district')}</option>
            {getDistricts(form.farm_division).map((district) => (
              <option key={district.id} value={district.name}>
                {locationLabel(district)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <strong>{t('pf_farm_upazila')}</strong>
          <select
            value={form.farm_upazila}
            disabled={!form.farm_district}
            onChange={(e) => setForm({
              ...form,
              farm_upazila: e.target.value,
              farm_union: ''
            })}
          >
            <option value="">{t('pf_select_upazila')}</option>
            {getUpazilas(
              form.farm_division,
              form.farm_district
            ).map((upazila) => (
              <option key={upazila.id} value={upazila.name}>
                {locationLabel(upazila)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <strong>{t('pf_farm_union')}</strong>
          <select
            value={form.farm_union}
            disabled={!form.farm_upazila}
            onChange={(e) => setForm({
              ...form,
              farm_union: e.target.value
            })}
          >
            <option value="">{t('pf_select_union')}</option>
            {getUnions(
              form.farm_division,
              form.farm_district,
              form.farm_upazila
            ).map((union) => (
              <option key={union.id} value={union.name}>
                {locationLabel(union)}
              </option>
            ))}
          </select>
        </div>

        {[
          ['pf_farm_village', 'farm_village'],
          ['pf_farm_post_office', 'farm_post_office'],
          ['pf_farm_postal_code', 'farm_postal_code'],
          ['pf_farm_address', 'farm_address_details'],
          ['pf_farm_size', 'farm_size'],
          ['pf_farm_size_unit_edit', 'farm_size_unit'],
          ['pf_main_crops', 'main_crops'],
          ['pf_experience_edit', 'farming_experience']
        ].map(([label, field]) => (
          <div key={field}>
            <strong>{t(label)}</strong>
            <input
              type={
                ['farm_size', 'farming_experience'].includes(field)
                  ? 'number'
                  : 'text'
              }
              min="0"
              value={form[field] ?? ''}
              onChange={(e) => setForm({
                ...form,
                [field]: e.target.value
              })}
              placeholder={t(label)}
            />
          </div>
        ))}

        <div style={{ gridColumn: '1 / -1' }}>
          <button
            type="button"
            className="btn"
            onClick={() => getCurrentLocation('farm')}
          >
            {t('pf_use_farm_location')}
          </button>

          {form.farm_latitude != null &&
            form.farm_longitude != null && (
              <p>
                {t('pf_latitude')} {form.farm_latitude}
                <br />
                {t('pf_longitude')} {form.farm_longitude}
              </p>
            )}
        </div>
      </div>
    ) : (
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 16
      }}>
        {[
          ['pf_farm_name', profile.farm_name],
          ['pf_division', profile.farm_division],
          ['pf_district', profile.farm_district],
          ['pf_upazila', profile.farm_upazila],
          ['pf_union', profile.farm_union],
          ['pf_village', profile.farm_village],
          ['pf_post_office', profile.farm_post_office],
          ['pf_postal_code', profile.farm_postal_code],
          ['pf_address_details', profile.farm_address_details],
          ['pf_farm_size', profile.farm_size],
          ['pf_size_unit', profile.farm_size_unit],
          ['pf_main_crops', profile.main_crops],
          ['pf_experience', profile.farming_experience]
        ].map(([label, value]) => (
          <div key={label}>
            <strong>{t(label)}</strong>
            <p>{value || t('pf_notset')}</p>
          </div>
        ))}
      </div>
    )}
  </div>
)}
  </div>

        {editing && (
          <button
            className="btn"
            onClick={handleSave}
            disabled={loading}
            style={{ marginTop: 20 }}
          >
            {loading ? t('pf_saving') : t('pf_save')}
          </button>
        )}
      </div>

      <div className="card" style={{ padding: 24, marginBottom: 24 }}>
        <h2>{t('pf_change_pw')}</h2>

        <form onSubmit={handlePasswordChange}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 16,
            margin: '18px 0'
          }}>
            <input
              type="password"
              placeholder={t('pf_current_pw')}
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({
                ...passwords,
                currentPassword: e.target.value
              })}
              required
            />

            <input
              type="password"
              placeholder={t('pf_new_pw')}
              minLength={8}
              value={passwords.newPassword}
              onChange={(e) => setPasswords({
                ...passwords,
                newPassword: e.target.value
              })}
              required
            />
          </div>

          <button className="btn" type="submit" disabled={loading}>
            {t('pf_update_pw')}
          </button>
        </form>
      </div>

      <div className="card" style={{
        padding: 24,
        border: '1px solid #fecaca'
      }}>
        <h2 style={{ color: '#dc2626' }}>{t('pf_danger')}</h2>
        <p>{t('pf_danger_text')}</p>
        <button
          className="btn"
          onClick={handleDeleteAccount}
          disabled={loading}
          style={{ background: '#dc2626', color: 'white' }}
        >
          {t('pf_delete')}
        </button>
      </div>
    </div>
  );
}
