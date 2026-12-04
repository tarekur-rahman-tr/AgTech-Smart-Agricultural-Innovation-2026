import { useEffect, useState } from 'react';
import { getQuestions, askQuestion } from '../services/api.js';
import Loader from '../components/Loader.jsx';

export default function AskExpert() {
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => getQuestions().then(setItems).catch(() => setError('Could not load questions. Try again.')).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (text.trim().length < 10) return setError('Describe your problem in at least 10 characters.');
    setError('');
    await askQuestion(text.trim());
    setText('');
    load();
  };

  return (
    <div className="container">
      <h1 className="title">Ask an Agronomist</h1>
      <form className="card" onSubmit={submit}>
        <label>Your question
          <textarea className="input" rows="4" value={text} onChange={(e) => setText(e.target.value)} placeholder="Describe the crop, the problem and when it started" />
        </label>
        <button className="btn" style={{ alignSelf: 'flex-start' }}>Send question</button>
      </form>
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <Loader />}
      {items.map((q) => (
        <div className="card" key={q.id}>
          <h3>{q.question}</h3>
          {q.status === 'answered'
            ? <p><strong>{q.agronomist || 'Agronomist'}:</strong> {q.answer}</p>
            : <p className="muted">Waiting for an agronomist to answer.</p>}
        </div>
      ))}
    </div>
  );
}
