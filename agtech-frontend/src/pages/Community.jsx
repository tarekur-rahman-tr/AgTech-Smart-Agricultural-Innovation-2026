import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPosts, createPost, addComment, deletePost, deleteComment, editPost, editComment } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';
import OptionsMenu from '../components/OptionsMenu.jsx';
import ImagePicker from '../components/ImagePicker.jsx';
import { askAndReport } from '../components/reportHelper.js';
import { useLang } from '../i18n/LanguageContext.jsx';

function Post({ post, canComment, onChange, me }) {
  const { t } = useLang();
  const [text, setText] = useState('');
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: post.title, body: post.body });
  const [editCommentId, setEditCommentId] = useState(null);
  const [commentDraft, setCommentDraft] = useState('');

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    await addComment(post.id, text.trim());
    setText('');
    onChange();
  };

  const removePost = async () => {
    if (!window.confirm(t('own_confirm_post'))) return;
    try { await deletePost(post.id); onChange(); } catch { window.alert(t('own_error')); }
  };

  const savePost = async () => {
    if (!draft.title.trim() || !draft.body.trim()) return;
    try {
      await editPost(post.id, draft.title.trim(), draft.body.trim());
      setEditing(false);
      onChange();
    } catch { window.alert(t('opt_error')); }
  };

  const saveComment = async (id) => {
    if (!commentDraft.trim()) return;
    try {
      await editComment(post.id, id, commentDraft.trim());
      setEditCommentId(null);
      onChange();
    } catch { window.alert(t('opt_error')); }
  };

  const removeComment = async (id) => {
    if (!window.confirm(t('own_confirm_comment'))) return;
    try { await deleteComment(post.id, id); onChange(); } catch { window.alert(t('own_error')); }
  };

  return (
    <article className="card">
      {editing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <textarea className="input" rows="3" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          <div className="row">
            <button type="button" className="btn small" onClick={savePost}>{t('opt_save')}</button>
            <button type="button" className="btn outline small" onClick={() => { setEditing(false); setDraft({ title: post.title, body: post.body }); }}>{t('opt_cancel')}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="card-top">
            <h3>{post.title}</h3>
            {me && post.user_id === me && (
              <OptionsMenu
                onEdit={() => { setDraft({ title: post.title, body: post.body }); setEditing(true); }}
                onDelete={removePost}
              />
            )}
            {me && post.user_id !== me && (
              <OptionsMenu onReport={() => askAndReport(t, 'post', post.id)} />
            )}
          </div>
          <p className="muted">{post.body}</p>
          {post.image_url && (
            <a href={post.image_url} target="_blank" rel="noopener noreferrer">
              <img className="attach" src={post.image_url} alt={t('img_attached')} loading="lazy" />
            </a>
          )}
        </>
      )}
      <p className="muted" style={{ fontSize: 14 }}>{post.author}{post.district && ` · ${post.district}`} · {post.comments.length} {t('com_comments')}</p>
      <div className="row">
        <button className="btn outline small" style={{ alignSelf: 'flex-start' }} onClick={() => setShow(!show)}>
          {show ? t('com_hide') : t('com_view')}
        </button>
      </div>
      {show && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {post.comments.length === 0 && <p className="muted">{t('com_none')}</p>}
          {post.comments.map((c) => (
            <div key={c.id} className="card-top">
              {editCommentId === c.id ? (
                <div className="row" style={{ flex: 1 }}>
                  <input className="input" style={{ flex: 1 }} value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} />
                  <button type="button" className="btn small" onClick={() => saveComment(c.id)}>{t('opt_save')}</button>
                  <button type="button" className="btn outline small" onClick={() => setEditCommentId(null)}>{t('opt_cancel')}</button>
                </div>
              ) : (
                <>
                  <p><strong>{c.author}:</strong> {c.text}</p>
                  {me && c.user_id === me && (
                    <OptionsMenu
                      onEdit={() => { setCommentDraft(c.text); setEditCommentId(c.id); }}
                      onDelete={() => removeComment(c.id)}
                    />
                  )}
                  {me && c.user_id !== me && (
                    <OptionsMenu onReport={() => askAndReport(t, 'comment', c.id)} />
                  )}
                </>
              )}
            </div>
          ))}
          {canComment ? (
            <form className="row" onSubmit={send}>
              <input className="input" aria-label={t('com_write')} style={{ flex: 1 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('com_write')} />
              <button className="btn small">{t('com_send')}</button>
            </form>
          ) : <p className="muted"><Link to="/login" style={{ color: 'var(--g9)', fontWeight: 600 }}>{t('nav_login')}</Link></p>}
        </div>
      )}
    </article>
  );
}

export default function Community() {
  const { user } = useAuth();
  const { t } = useLang();
  const [posts, setPosts] = useState([]);
  const [form, setForm] = useState({ title: '', body: '', image: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => getPosts().then(setPosts).catch(() => setError(t('com_err_load'))).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return setError(t('com_err_empty'));
    setError('');
    try {
      await createPost(form);
      setForm({ title: '', body: '', image: null });
      load();
    } catch (err) {
      setError(err.response?.data?.message || t('com_err_photo'));
    }
  };

  return (
    <div className="container">
      <h1 className="title">{t('com_title')}</h1>
      {user ? (
        <form className="card" onSubmit={submit}>
          <label>{t('com_post_title')}<input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label>{t('com_share')}
            <textarea className="input" rows="3" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </label>
          <ImagePicker file={form.image} onChange={(image) => setForm({ ...form, image })} onError={setError} />
          <button className="btn" style={{ alignSelf: 'flex-start' }}>{t('com_post')}</button>
        </form>
      ) : <div className="ok"><Link to="/login">{t('nav_login')}</Link> {t('com_login_to_share')}</div>}
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <Loader />}
      {posts.map((p) => <Post key={p.id} post={p} canComment={!!user} onChange={load} me={user?.id} />)}
    </div>
  );
}
