import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPosts, createPost, addComment } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';

function Post({ post, canComment, onChange }) {
  const [text, setText] = useState('');
  const [show, setShow] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    await addComment(post.id, text.trim());
    setText('');
    onChange();
  };

  return (
    <article className="card">
      <h3>{post.title}</h3>
      <p className="muted">{post.body}</p>
      <p className="muted" style={{ fontSize: 14 }}>{post.author}{post.district && ` · ${post.district}`} · {post.comments.length} comments</p>
      <button className="btn outline small" style={{ alignSelf: 'flex-start' }} onClick={() => setShow(!show)}>
        {show ? 'Hide comments' : 'View comments'}
      </button>
      {show && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {post.comments.length === 0 && <p className="muted">No comments yet.</p>}
          {post.comments.map((c) => <p key={c.id}><strong>{c.author}:</strong> {c.text}</p>)}
          {canComment ? (
            <form className="row" onSubmit={send}>
              <input className="input" aria-label="Write a comment" style={{ flex: 1 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment" />
              <button className="btn small">Comment</button>
            </form>
          ) : <p className="muted"><Link to="/login" style={{ color: 'var(--g9)', fontWeight: 600 }}>Login</Link> to comment.</p>}
        </div>
      )}
    </article>
  );
}

export default function Community() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [form, setForm] = useState({ title: '', body: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => getPosts().then(setPosts).catch(() => setError('Could not load posts. Try again.')).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return setError('Add a title and a message before posting.');
    setError('');
    await createPost(form);
    setForm({ title: '', body: '' });
    load();
  };

  return (
    <div className="container">
      <h1 className="title">Community</h1>
      {user ? (
        <form className="card" onSubmit={submit}>
          <label>Title<input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label>Share a tip or ask a question
            <textarea className="input" rows="3" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </label>
          <button className="btn" style={{ alignSelf: 'flex-start' }}>Post</button>
        </form>
      ) : <div className="ok"><Link to="/login">Login</Link> to share a post.</div>}
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <Loader />}
      {posts.map((p) => <Post key={p.id} post={p} canComment={!!user} onChange={load} />)}
    </div>
  );
}
