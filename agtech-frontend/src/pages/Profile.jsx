
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import bdLocations from '../data/bdLocations.json';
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
      setError('Only JPG, PNG and WebP images are allowed.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be smaller than 5 MB.');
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
      setMessage('Profile photo updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Photo upload failed.');
    } finally {
      setLoading(false);
    }
  };
 
  
const getCurrentLocation = async (type = 'home') => {
  if (!navigator.geolocation) {
    setError('Geolocation is not supported by your browser.');
    return;
  }

  setError('');
  setMessage('Getting your current location...');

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

        setMessage('Location and available address details captured. Please verify them.');
      } catch (error) {
        setMessage('GPS saved, but address lookup failed. Please fill the address manually.');
      }
    },
    (err) => {
      setMessage('');

      setError(
        err.code === 1
          ? 'Location permission denied. Please allow location access.'
          : 'Unable to get your current location. Please try again.'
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
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Profile update failed.');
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
      setError(err.response?.data?.message || 'Password update failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete your account?'
    );

    if (!confirmed) return;

    try {
      setLoading(true);
      await deleteAccount();
      localStorage.removeItem('token');
      window.location.href = '/login';
    } catch (err) {
      setError(err.response?.data?.message || 'Account deletion failed.');
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 1000 }}>
      <div style={{ marginBottom: 28 }}>
        <h1 className="title">My Profile</h1>
        <p style={{ color: '#64748b' }}>
          Manage your personal information and account settings.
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
            <h2 style={{ margin: '0 0 6px' }}>{profile.name || 'User'}</h2>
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
              {profile.role || 'User'}
            </span>
          </div>

          <div>
            <label className="btn" style={{
              display: 'inline-block',
              cursor: 'pointer'
            }}>
              Choose Photo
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
                Upload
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
          <h2>Personal Information</h2>
          <button
            className="btn"
            onClick={() => {
              setEditing(!editing);
              setMessage('');
              setError('');
            }}
          >
            {editing ? 'Cancel' : 'Edit Profile'}
          </button>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 18,
          marginTop: 20
        }}>
          <div>
            <strong>Full Name</strong>
            {editing ? (
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            ) : <p>{profile.name || 'Not set'}</p>}
          </div>

          <div>
            <strong>Email Address</strong>
            <p>{profile.email || 'Not set'}</p>
          </div>

          <div>
            <strong>Phone Number</strong>
            {editing ? (
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            ) : <p>{profile.phone || 'Not set'}</p>}
          </div>

          <div>
            <strong>District</strong>
            {editing ? (
              <input
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
              />
            ) : <p>{profile.district || 'Not set'}</p>}
          </div>

          <div>
            <strong>Account Role</strong>
            <p style={{ textTransform: 'capitalize' }}>
              {profile.role || 'Not set'}
            </p>
          </div>
            <div style={{ gridColumn: '1 / -1', marginTop: 20 }}>
  
  <h3>Home Address</h3>

  {editing ? (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: 16
    }}>
      <div>
        <strong>Division</strong>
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
          <option value="">Select Division</option>
          {bdLocations.map((division) => (
            <option key={division.id} value={division.name}>
              {locationLabel(division)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <strong>District</strong>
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
          <option value="">Select District</option>
          {getDistricts(form.division).map((district) => (
            <option key={district.id} value={district.name}>
              {locationLabel(district)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <strong>Upazila</strong>
        <select
          value={form.upazila}
          disabled={!form.district}
          onChange={(e) => setForm({
            ...form,
            upazila: e.target.value,
            union_name: ''
          })}
        >
          <option value="">Select Upazila</option>
          {getUpazilas(form.division, form.district).map((upazila) => (
            <option key={upazila.id} value={upazila.name}>
              {locationLabel(upazila)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <strong>Union</strong>
        <select
          value={form.union_name}
          disabled={!form.upazila}
          onChange={(e) => setForm({
            ...form,
            union_name: e.target.value
          })}
        >
          <option value="">Select Union</option>
          {getUnions(form.division, form.district, form.upazila).map((union) => (
            <option key={union.id} value={union.name}>
              {locationLabel(union)}
            </option>
          ))}
        </select>
      </div>

      {[
        ['Village', 'village'],
        ['Post Office', 'post_office'],
        ['Postal Code', 'postal_code'],
        ['House / Road / Address Details', 'address_details']
      ].map(([label, field]) => (
        <div key={field}>
          <strong>{label}</strong>
          <input
            value={form[field] || ''}
            onChange={(e) => setForm({
              ...form,
              [field]: e.target.value
            })}
            placeholder={label}
          />
        </div>
      ))}
      <div style={{ gridColumn: '1 / -1' }}>
  <button
    type="button"
    className="btn"
    onClick={() => getCurrentLocation('home')}
  >
    Use My Current Location
  </button>

  {form.latitude != null && form.longitude != null && (
    <p>
      Latitude: {form.latitude}
      <br />
      Longitude: {form.longitude}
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
        ['Division', profile.division],
        ['District', profile.district],
        ['Upazila', profile.upazila],
        ['Union', profile.union_name],
        ['Village', profile.village],
        ['Post Office', profile.post_office],
        ['Postal Code', profile.postal_code],
        ['Address Details', profile.address_details]
      ].map(([label, value]) => (
        <div key={label}>
          <strong>{label}</strong>
          <p>{value || 'Not set'}</p>
        </div>
      ))}
    </div>
  )}
</div>
    {profile.role === 'farmer' && (
  <div style={{ gridColumn: '1 / -1', marginTop: 28 }}>
    <h3>Farm Information & Location</h3>

    {editing ? (
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 16
      }}>
        <div>
          <strong>Farm Name</strong>
          <input
            value={form.farm_name}
            onChange={(e) => setForm({
              ...form,
              farm_name: e.target.value
            })}
            placeholder="Enter farm name"
          />
        </div>

        <div>
          <strong>Farm Division</strong>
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
            <option value="">Select Division</option>
            {bdLocations.map((division) => (
              <option key={division.id} value={division.name}>
                {locationLabel(division)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <strong>Farm District</strong>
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
            <option value="">Select District</option>
            {getDistricts(form.farm_division).map((district) => (
              <option key={district.id} value={district.name}>
                {locationLabel(district)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <strong>Farm Upazila</strong>
          <select
            value={form.farm_upazila}
            disabled={!form.farm_district}
            onChange={(e) => setForm({
              ...form,
              farm_upazila: e.target.value,
              farm_union: ''
            })}
          >
            <option value="">Select Upazila</option>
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
          <strong>Farm Union</strong>
          <select
            value={form.farm_union}
            disabled={!form.farm_upazila}
            onChange={(e) => setForm({
              ...form,
              farm_union: e.target.value
            })}
          >
            <option value="">Select Union</option>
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
          ['Farm Village', 'farm_village'],
          ['Farm Post Office', 'farm_post_office'],
          ['Farm Postal Code', 'farm_postal_code'],
          ['Farm Address Details', 'farm_address_details'],
          ['Farm Size', 'farm_size'],
          ['Farm Size Unit (Acre / Bigha / Hectare)', 'farm_size_unit'],
          ['Main Crops', 'main_crops'],
          ['Farming Experience (Years)', 'farming_experience']
        ].map(([label, field]) => (
          <div key={field}>
            <strong>{label}</strong>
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
              placeholder={label}
            />
          </div>
        ))}

        <div style={{ gridColumn: '1 / -1' }}>
          <button
            type="button"
            className="btn"
            onClick={() => getCurrentLocation('farm')}
          >
            Use Current Farm Location
          </button>

          {form.farm_latitude != null &&
            form.farm_longitude != null && (
              <p>
                Latitude: {form.farm_latitude}
                <br />
                Longitude: {form.farm_longitude}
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
          ['Farm Name', profile.farm_name],
          ['Division', profile.farm_division],
          ['District', profile.farm_district],
          ['Upazila', profile.farm_upazila],
          ['Union', profile.farm_union],
          ['Village', profile.farm_village],
          ['Post Office', profile.farm_post_office],
          ['Postal Code', profile.farm_postal_code],
          ['Address Details', profile.farm_address_details],
          ['Farm Size', profile.farm_size],
          ['Size Unit', profile.farm_size_unit],
          ['Main Crops', profile.main_crops],
          ['Farming Experience', profile.farming_experience]
        ].map(([label, value]) => (
          <div key={label}>
            <strong>{label}</strong>
            <p>{value || 'Not set'}</p>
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
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        )}
      </div>

      <div className="card" style={{ padding: 24, marginBottom: 24 }}>
        <h2>Change Password</h2>

        <form onSubmit={handlePasswordChange}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 16,
            margin: '18px 0'
          }}>
            <input
              type="password"
              placeholder="Current password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({
                ...passwords,
                currentPassword: e.target.value
              })}
              required
            />

            <input
              type="password"
              placeholder="New password (minimum 6 characters)"
              minLength={6}
              value={passwords.newPassword}
              onChange={(e) => setPasswords({
                ...passwords,
                newPassword: e.target.value
              })}
              required
            />
          </div>

          <button className="btn" type="submit" disabled={loading}>
            Update Password
          </button>
        </form>
      </div>

      <div className="card" style={{
        padding: 24,
        border: '1px solid #fecaca'
      }}>
        <h2 style={{ color: '#dc2626' }}>Danger Zone</h2>
        <p>Deleting your account is permanent and cannot be undone.</p>
        <button
          className="btn"
          onClick={handleDeleteAccount}
          disabled={loading}
          style={{ background: '#dc2626', color: 'white' }}
        >
          Delete My Account
        </button>
      </div>
    </div>
  );
}
