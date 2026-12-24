import { reportItem } from '../services/api.js';

// Asks the user for a short reason, then sends the report to the admin.
export async function askAndReport(t, type, id) {
  const reason = window.prompt(t('rep_prompt'));
  if (!reason || reason.trim().length < 3) return;
  try {
    await reportItem(type, id, reason.trim());
    window.alert(t('rep_thanks'));
  } catch (err) {
    window.alert(err.response?.data?.message || t('rep_error'));
  }
}
