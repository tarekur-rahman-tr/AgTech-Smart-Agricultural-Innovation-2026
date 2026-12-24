import { useEffect, useRef, useState } from 'react';
import { useLang } from '../i18n/LanguageContext.jsx';

// A "three dots" button that opens a small menu.
// Owners get Edit and Delete; other logged-in users get Report.
export default function OptionsMenu({ onEdit, onDelete, onReport }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  // Close when the user clicks anywhere else or presses Escape
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pick = (fn) => () => { setOpen(false); fn(); };

  return (
    <div className="opt" ref={box}>
      <button
        type="button"
        className="opt-btn"
        aria-label={t('opt_more')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        ⋮
      </button>
      {open && (
        <div className="opt-menu" role="menu">
          {onEdit && <button type="button" role="menuitem" onClick={pick(onEdit)}>{t('opt_edit')}</button>}
          {onDelete && <button type="button" role="menuitem" className="danger" onClick={pick(onDelete)}>{t('own_delete')}</button>}
          {onReport && <button type="button" role="menuitem" onClick={pick(onReport)}>{t('rep_report')}</button>}
        </div>
      )}
    </div>
  );
}
