import bdLocations from '../data/bdLocations.json';
import { useLang } from '../i18n/LanguageContext.jsx';

// Bangladesh address dropdowns: division > district > upazila > union.
// Each list shows only the places inside the one chosen before it.
export const districtsOf = (division) =>
  bdLocations.find((d) => d.name === division)?.districts || [];
export const upazilasOf = (division, district) =>
  districtsOf(division).find((d) => d.name === district)?.upazilas || [];
export const unionsOf = (division, district, upazila) =>
  upazilasOf(division, district).find((u) => u.name === upazila)?.unions || [];

const label = (item) => `${item.name} / ${item.bn_name}`;
const LEVELS = { district: 2, upazila: 3, union: 4 };

// value: { division, district, upazila, union_name }. onChange gets the whole value back, updated.
// depth: how far down to go ('district', 'upazila' or 'union').
// filter: true shows "All ..." choices, for searching instead of filling in a form.
export default function LocationSelect({ value, onChange, depth = 'union', filter = false }) {
  const { t } = useLang();
  const levels = LEVELS[depth] || 4;
  const v = { division: '', district: '', upazila: '', union_name: '', ...value };

  const empty = (formKey, filterKey) => (
    <option value="">{filter ? t(filterKey) : t(formKey)}</option>
  );

  return (
    <div className="loc-grid">
      <label>
        {t('pf_division')}
        <select
          className="input"
          value={v.division}
          onChange={(e) => onChange({ ...v, division: e.target.value, district: '', upazila: '', union_name: '' })}
        >
          {empty('pf_select_division', 'loc_all_division')}
          {bdLocations.map((d) => <option key={d.id} value={d.name}>{label(d)}</option>)}
        </select>
      </label>

      <label>
        {t('pf_district')}
        <select
          className="input"
          value={v.district}
          disabled={!v.division}
          onChange={(e) => onChange({ ...v, district: e.target.value, upazila: '', union_name: '' })}
        >
          {empty('pf_select_district', 'loc_all_district')}
          {districtsOf(v.division).map((d) => <option key={d.id} value={d.name}>{label(d)}</option>)}
        </select>
      </label>

      {levels >= 3 && (
        <label>
          {t('pf_upazila')}
          <select
            className="input"
            value={v.upazila}
            disabled={!v.district}
            onChange={(e) => onChange({ ...v, upazila: e.target.value, union_name: '' })}
          >
            {empty('pf_select_upazila', 'loc_all_upazila')}
            {upazilasOf(v.division, v.district).map((u) => <option key={u.id} value={u.name}>{label(u)}</option>)}
          </select>
        </label>
      )}

      {levels >= 4 && (
        <label>
          {t('pf_union')}
          <select
            className="input"
            value={v.union_name}
            disabled={!v.upazila}
            onChange={(e) => onChange({ ...v, union_name: e.target.value })}
          >
            <option value="">{t('pf_select_union')}</option>
            {unionsOf(v.division, v.district, v.upazila).map((u) => <option key={u.id} value={u.name}>{label(u)}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
