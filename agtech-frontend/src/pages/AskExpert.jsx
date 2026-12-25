import { useEffect, useState } from 'react';
import { getQuestions, askQuestion, answerQuestion, deleteQuestion, editQuestion } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';
import Loader from '../components/Loader.jsx';
import OptionsMenu from '../components/OptionsMenu.jsx';
import ImagePicker from '../components/ImagePicker.jsx';
import { askAndReport } from '../components/reportHelper.js';

export default function AskExpert() {
  const { user } = useAuth();
  const { t } = useLang();
  const canAsk = ['farmer', 'admin'].includes(user?.role);
  const canAnswer = ['agronomist', 'admin'].includes(user?.role);
  const [replies, setReplies] = useState({});
  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState('');
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => getQuestions().then(setItems).catch(() => setError(t('ask_err_load'))).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (text.trim().length < 10) return setError(t('ask_err_short'));
    setError('');
    try {
      await askQuestion(text.trim(), photo);
      setText('');
      setPhoto(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || t('ask_err_send'));
    }
  };

  const saveEdit = async () => {
    if (draft.trim().length < 10) return setError(t('ask_err_short'));
    setError('');
    try {
      await editQuestion(editId, draft.trim());
      setEditId(null);
      load();
    } catch (err) {
      setError(err.response?.status === 409 ? t('opt_answered') : (err.response?.data?.message || t('opt_error')));
    }
  };

  const removeQuestion = async (id) => {
    if (!window.confirm(t('own_confirm_question'))) return;
    try {
      await deleteQuestion(id);
      load();
    } catch (err) {
      setError(err.response?.data?.message || t('own_error'));
    }
  };

  const sendAnswer = async (id) => {
    const answer = (replies[id] || '').trim();
    if (answer.length < 5) return setError(t('ask_err_answer_short'));
    setError('');
    try {
      await answerQuestion(id, answer);
      setReplies({ ...replies, [id]: '' });
      load();
    } catch (err) {
      setError(err.response?.data?.message || t('ask_err_answer'));
    }
  };

  return (
    <div className="container">
      <h1 className="title">{t('ask_title')}</h1>
      {canAsk && <form className="card" onSubmit={submit}>
        <label>{t('ask_label')}
          <textarea className="input" rows="4" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('ask_placeholder')} />
        </label>
        <ImagePicker file={photo} onChange={setPhoto} onError={setError} />
        <button className="btn" style={{ alignSelf: 'flex-start' }}>{t('ask_send')}</button>
      </form>}
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <Loader />}
      {items.map((q) => (
        <div className="card" key={q.id}>
          {editId === q.id ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea className="input" rows="3" value={draft} onChange={(e) => setDraft(e.target.value)} />
              <div className="row">
                <button type="button" className="btn small" onClick={saveEdit}>{t('opt_save')}</button>
                <button type="button" className="btn outline small" onClick={() => setEditId(null)}>{t('opt_cancel')}</button>
              </div>
            </div>
          ) : (
            <>
            <div className="card-top">
              <h3>{q.question}</h3>
              {user && q.user_id === user.id && (
                <OptionsMenu
                  onEdit={() => {
                    if (q.status === 'answered') { setError(t('opt_answered')); return; }
                    setDraft(q.question); setEditId(q.id);
                  }}
                  onDelete={() => removeQuestion(q.id)}
                />
              )}
              {user && q.user_id !== user.id && (
                <OptionsMenu onReport={() => askAndReport(t, 'question', q.id)} />
              )}
            </div>
            {q.image_url && (
              <a href={q.image_url} target="_blank" rel="noopener noreferrer">
                <img className="attach" src={q.image_url} alt={t('img_attached')} loading="lazy" />
              </a>
            )}
            </>
          )}
          {q.status === 'answered'
            ? <p><strong>{q.agronomist || t('ask_agronomist')}:</strong> {q.answer}</p>
            : <p className="muted">{t('ask_waiting')}</p>}
          {canAnswer && q.status !== 'answered' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                className="input"
                rows="3"
                placeholder={t('ask_answer_ph')}
                value={replies[q.id] || ''}
                onChange={(e) => setReplies({ ...replies, [q.id]: e.target.value })}
              />
              <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => sendAnswer(q.id)}>
                {t('ask_answer_btn')}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
