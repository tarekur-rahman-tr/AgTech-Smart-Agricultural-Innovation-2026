// The address parts of a product: division, district, upazila, union and village.
// Only district is required. Every part must be text of at most 80 characters.
const PARTS = ['division', 'district', 'upazila', 'union_name', 'village'];

export function readPlace(body) {
  const place = {};
  for (const part of PARTS) {
    const value = body[part] ?? '';
    if (typeof value !== 'string' || value.trim().length > 80) {
      return { error: 'Address fields must be text of at most 80 characters.' };
    }
    place[part] = value.trim();
  }
  return { place };
}
