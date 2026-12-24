
import jwt from 'jsonwebtoken';

export function makeToken(user) {
  return jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d'
  });
}

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    district: user.district || '',
    role: user.role,
    image_url: user.image_url || null,

    // Home address
    division: user.division || '',
    upazila: user.upazila || '',
    union_name: user.union_name || '',
    village: user.village || '',
    post_office: user.post_office || '',
    postal_code: user.postal_code || '',
    address_details: user.address_details || '',
    latitude: user.latitude ?? null,
    longitude: user.longitude ?? null,

    // Farm information
    farm_name: user.farm_name || '',
    farm_division: user.farm_division || '',
    farm_district: user.farm_district || '',
    farm_upazila: user.farm_upazila || '',
    farm_union: user.farm_union || '',
    farm_village: user.farm_village || '',
    farm_post_office: user.farm_post_office || '',
    farm_postal_code: user.farm_postal_code || '',
    farm_address_details: user.farm_address_details || '',
    farm_latitude: user.farm_latitude ?? null,
    farm_longitude: user.farm_longitude ?? null,
    farm_size: user.farm_size ?? null,
    farm_size_unit: user.farm_size_unit || '',
    main_crops: user.main_crops || '',
    farming_experience: user.farming_experience ?? null
  };
}
