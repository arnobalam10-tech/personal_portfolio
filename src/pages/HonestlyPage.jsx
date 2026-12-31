import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const MAX = 3000;

const QUESTIONS = [
  {
    id: 'moment',
    title: 'What did I do to you in 2026 that made you happy?',
    hint: 'A moment, big or small, when you thought “I’m glad Arnob did that.” What happened, and how did it feel?',
  },
  {
    id: 'advice',
    title: 'What is one thing I could do in 2027 to be a better person?',
    hint: 'A habit to drop, something to start, or what you have wanted to tell me but never did.',
  },
];

function Frame({ children }) {
  return (
    <div className="site">
      <main className="honest">{children}</main>
    </div>
  );
}

export function HonestlyPage() {
  const [answers, setAnswers] = useState({ moment: '', advice: '', website: '' });
  const [status, setStatus] = useState('idle');

  const set = (e) => {
    setAnswers({ ...answers, [e.target.name]: e.target.value });
    if (status !== 'sending') setStatus('idle');
  };

  async function send(e) {
    e.preventDefault();
    if (!answers.moment.trim() && !answers.advice.trim()) {
      setStatus('empty');
      return;
    }
    setStatus('sending');
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(answers),
      });
      if (!res.ok) throw new Error(res.status);
      setAnswers({ moment: '', advice: '', website: '' });
      setStatus('sent');
      window.scrollTo(0, 0);
    } catch {
      setStatus('failed');
    }
  }

  if (status === 'sent') {
    return (
      <Frame>
        <h1 className="display" role="status">Thank you for telling me.</h1>
        <p className="honest-intro">I’ll read it, and I won’t know it was you. Here’s to a better 2027.</p>
        <button type="button" className="honest-again" onClick={() => setStatus('idle')}>Write another</button>
      </Frame>
    );
  }

  return (
    <Frame>
      <h1 className="display">Be honest with me.</h1>
      <p className="honest-intro">
        Two questions about the year behind us and the one ahead. Answer both, or just one.
        I only see your words and the day they were sent, so leave out anything that gives you away.
      </p>
      <form onSubmit={send}>
        {QUESTIONS.map((q) => (
          <div className="honest-q" key={q.id}>
            <label className="display" htmlFor={q.id}>{q.title}</label>
            <p id={`${q.id}-hint`}>{q.hint}</p>
            <textarea
              id={q.id}
              name={q.id}
              rows={5}
              maxLength={MAX}
              value={answers[q.id]}
              onChange={set}
              aria-describedby={`${q.id}-hint`}
            />
          </div>
        ))}
        <input
          className="honest-trap"
          name="website"
          value={answers.website}
          onChange={set}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
        <button type="submit" className="btn-gloss" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending…' : 'Send anonymously'}
        </button>
        <p className="honest-note" role="alert">
          {status === 'empty' && 'Write an answer to at least one question first.'}
          {status === 'failed' && 'That didn’t send. Your words are still here, so please try again.'}
        </p>
      </form>
      <p className="honest-sign">Arnob</p>
    </Frame>
  );
}

const formatDay = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });

export function HonestlyInbox() {
  const key = useLocation().hash.slice(1);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let live = true;
    fetch('/api/notes', { headers: { Authorization: `Bearer ${key}` } })
      .then(async (res) => {
        if (res.status === 404) return { error: 'This link isn’t complete. Open the full private link, including the part after the #.' };
        if (!res.ok) throw new Error(res.status);
        return res.json();
      })
      .catch(() => ({ error: 'The answers couldn’t load. Refresh to try again.' }))
      .then((next) => { if (live) setResult(next); });
    return () => { live = false; };
  }, [key]);

  const notes = result?.notes;
  return (
    <Frame>
      <h1 className="display">What they told you</h1>
      <p className="honest-intro" role="status">
        {!result && 'Loading…'}
        {result?.error}
        {notes && (notes.length === 0
          ? 'No answers yet. They’ll show up here once your friends reply.'
          : `${notes.length} ${notes.length === 1 ? 'reply' : 'replies'}, newest first.`)}
      </p>
      {notes?.map((note, i) => (
        <article className="honest-reply" key={i}>
          <p className="honest-day">{formatDay(note.day)}</p>
          {note.moment && <><h2>What made them happy</h2><p>{note.moment}</p></>}
          {note.advice && <><h2>For a better 2027</h2><p>{note.advice}</p></>}
        </article>
      ))}
    </Frame>
  );
}
