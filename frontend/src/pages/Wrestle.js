import React, { useEffect, useMemo, useState } from 'react';
import './Wrestle.css';
import { IMAGES_CDN, IMAGE_VERSION } from '../config';

const MAX_GUESSES = 10;
const FALLBACK_IMAGE = 'https://static.wikia.nocookie.net/cjdm-wrestling/images/0/0a/Vacant_Superstar.png';

function puzzleId() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateFromPuzzleId(id) {
  const [year, month, day] = id.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function dateId(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function restoreGame(id) {
  const saved = window.localStorage.getItem(`wrestle-game-${id}`);
  if (!saved) return { started: false, guesses: [], status: '' };
  try {
    const game = JSON.parse(saved);
    return { started: Boolean(game.started || game.guesses?.length || game.status), guesses: game.guesses || [], status: game.status || '' };
  } catch {
    return { started: false, guesses: [], status: '' };
  }
}

function sameValue(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    const left = Array.isArray(a) ? a : [a];
    const right = Array.isArray(b) ? b : [b];
    return left.some(value => right.includes(value));
  }
  return a === b;
}

function wrestlerImage(entity) {
  return `${IMAGES_CDN}/thumbs/${(entity.imageURL || '').replace(/^\/+/, '')}?v=${IMAGE_VERSION}`;
}

const countryCodes = {
  Australia: 'AU',
  Canada: 'CA',
  England: 'GB',
  Japan: 'JP',
  Mexico: 'MX',
  'New Zealand': 'NZ',
  'Saudi Arabia': 'SA',
  Russia: 'RU',
  'United States': 'US'
};

function countryFlag(country) {
  const code = countryCodes[country];
  return code ? [...code].map(letter => String.fromCodePoint(letter.charCodeAt(0) + 127397)).join('') : '';
}

function GuessRow({ guess, answer }) {
  const cells = [
    { label: 'Debut', value: guess.debutYear, match: guess.debutYear === answer.debutYear, direction: guess.debutYear < answer.debutYear ? '↑' : guess.debutYear > answer.debutYear ? '↓' : '' },
    { label: 'Gender', value: guess.gender, match: sameValue(guess.gender, answer.gender) },
    { label: 'Country', value: guess.country, match: sameValue(guess.country, answer.country), flag: countryFlag(guess.country) },
    { label: 'First Promotion', value: guess.debutPromotion, match: sameValue(guess.debutPromotion, answer.debutPromotion) },
    { label: 'Members', value: guess.memberCount ?? 1, match: (guess.memberCount ?? 1) === (answer.memberCount ?? 1), direction: (guess.memberCount ?? 1) < (answer.memberCount ?? 1) ? '↑' : (guess.memberCount ?? 1) > (answer.memberCount ?? 1) ? '↓' : '' },
    { label: 'Status', value: guess.activeStatus, match: sameValue(guess.activeStatus, answer.activeStatus) }
  ];
  return <div className="wrestle-guess-row">
    <div className="wrestle-guess-name">
      <img
        src={wrestlerImage(guess)}
        alt=""
        className="wrestle-guess-image"
        onError={event => {
          if (event.currentTarget.dataset.fallbackApplied) return;
          event.currentTarget.dataset.fallbackApplied = 'true';
          event.currentTarget.src = FALLBACK_IMAGE;
        }}
      />
      <span>{guess.name}</span>
    </div>
    {cells.map(cell => <div key={cell.label} className={`wrestle-tile ${cell.flag ? 'wrestle-country-tile' : ''} ${cell.match ? 'is-match' : 'is-miss'}`}>
      {!cell.flag && <span>{cell.label}</span>}
      {cell.flag && <span className="wrestle-country-flag" aria-label={cell.value}>{cell.flag}</span>}
      <strong>{cell.value} {cell.direction}</strong>
    </div>)}
  </div>;
}

export default function Wrestle() {
  const [entities, setEntities] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [selectedPuzzleId, setSelectedPuzzleId] = useState(puzzleId());
  const [showPrevious, setShowPrevious] = useState(false);
  const [started, setStarted] = useState(false);
  const [query, setQuery] = useState('');
  const [guesses, setGuesses] = useState([]);
  const [status, setStatus] = useState('');
  const currentPuzzleId = selectedPuzzleId;

  useEffect(() => {
    Promise.all([
      fetch(`${process.env.PUBLIC_URL}/game/wrestlers.json`).then(response => response.json()),
      fetch(`${process.env.PUBLIC_URL}/game/wrestle-schedule.json`).then(response => response.json())
    ])
      .then(([wrestlerData, scheduleData]) => {
        setEntities(wrestlerData);
        setSchedule(scheduleData);
        const game = restoreGame(currentPuzzleId);
        setStarted(game.started);
        setGuesses(game.guesses);
        setStatus(game.status);
      })
      .catch(() => setStatus('The game could not be loaded. Please try again later.'));
  }, [currentPuzzleId]);

  const answer = useMemo(() => {
    const scheduled = schedule.find(game => game.id === currentPuzzleId);
    return scheduled ? entities.find(entity => entity.id === scheduled.answerId) || null : null;
  }, [currentPuzzleId, entities, schedule]);
  const suggestions = query.trim() ? entities.filter(entity =>
    entity.name.toLowerCase().includes(query.toLowerCase()) &&
    !guesses.some(guess => guess.id === entity.id)
  ) : [];
  const finished = status === 'won' || status === 'lost';

  const today = dateFromPuzzleId(puzzleId());
  const scheduledIds = new Set(schedule.map(game => game.id));
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return date;
  });
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthDays = Array.from({ length: new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() }, (_, index) => {
    const date = new Date(monthStart);
    date.setDate(index + 1);
    return date;
  });
  const monthLeadingBlanks = Array.from({ length: monthStart.getDay() });

  const selectPuzzle = id => {
    if (!scheduledIds.has(id) || dateFromPuzzleId(id) > today) return;
    const game = restoreGame(id);
    setSelectedPuzzleId(id);
    setStarted(true);
    setGuesses(game.guesses);
    setStatus(game.status);
    setShowPrevious(false);
  };

  useEffect(() => {
    if (!entities.length || !schedule.length) return;
    window.localStorage.setItem(`wrestle-game-${currentPuzzleId}`, JSON.stringify({
      started,
      guesses,
      status
    }));
  }, [currentPuzzleId, entities.length, schedule.length, started, guesses, status]);

  const chooseGuess = entity => {
    if (!answer || finished || guesses.length >= MAX_GUESSES) return;
    const next = [...guesses, entity];
    setGuesses(next);
    setQuery('');
    if (entity.id === answer.id) setStatus('won');
    else if (next.length >= MAX_GUESSES) setStatus('lost');
  };

  return <section className="wrestle-page">
    <div className="wrestle-shell">
      <div className="wrestle-title-wrap">
        <span className="wrestle-turnbuckle wrestle-turnbuckle-left" aria-hidden="true"><i></i><i></i><i></i></span>
        <h1>Wrestle</h1>
        <span className="wrestle-turnbuckle wrestle-turnbuckle-right" aria-hidden="true"><i></i><i></i><i></i></span>
      </div>
      {!showPrevious && !started ? <div className="wrestle-intro">
        <p className="wrestle-subtitle">Guess today’s wrestler, tag team, or faction in ten tries.</p>
        <button className="wrestle-play" onClick={() => setStarted(true)}>Play</button>
        <div className="wrestle-week-calendar" aria-label="This week's games">
          {weekDates.map(date => {
            const id = dateId(date);
            const enabled = date <= today && scheduledIds.has(id);
            return <button key={id} className={'wrestle-week-day ' + (enabled ? 'is-enabled' : 'is-disabled')} disabled={!enabled} onClick={() => selectPuzzle(id)}>
              <span>{date.toLocaleDateString('en-GB', { weekday: 'short' })}</span><strong>{date.getDate()}</strong>
            </button>;
          })}
        </div>
        <button className="wrestle-previous-button" onClick={() => setShowPrevious(true)}><span aria-hidden="true">▦</span> Previous games</button>
      </div> : showPrevious ? <div className="wrestle-archive">
        <div className="wrestle-archive-title"><button onClick={() => setShowPrevious(false)} aria-label="Back to Wrestle">‹</button><h2>Previous games</h2></div>
        <div className="wrestle-archive-heading"><button disabled aria-label="Previous month">‹</button><strong>{today.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong><button disabled aria-label="Next month">›</button></div>
        <div className="wrestle-month-calendar wrestle-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day}>{day}</span>)}</div>
        <div className="wrestle-month-calendar">{monthLeadingBlanks.map((_, index) => <span key={'blank-' + index} />)}
          {monthDays.map(date => {
            const id = dateId(date);
            const enabled = date <= today && scheduledIds.has(id);
            return <button key={id} className={(enabled ? 'is-enabled ' : 'is-disabled ') + (id === currentPuzzleId ? 'is-selected' : '')} disabled={!enabled} onClick={() => selectPuzzle(id)}>{date.getDate()}</button>;
          })}
        </div>
      </div> : <>
        <div className="wrestle-game-top">
          <button className="wrestle-game-back" onClick={() => { setStarted(false); setShowPrevious(currentPuzzleId !== puzzleId()); }} aria-label="Back to game calendar">‹</button>
          <span>Guess {Math.min(guesses.length + 1, MAX_GUESSES)} of {MAX_GUESSES}</span>
        </div>
        {!finished && <div className="wrestle-search-wrap">
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Type a guess here…" aria-label="Guess a wrestler" autoFocus />
          {suggestions.length > 0 && <div className="wrestle-suggestions">{suggestions.map(entity => <button key={entity.id} onClick={() => chooseGuess(entity)}>
            <img
              src={wrestlerImage(entity)}
              alt=""
              className="wrestle-suggestion-image"
              onError={event => {
                if (event.currentTarget.dataset.fallbackApplied) return;
                event.currentTarget.dataset.fallbackApplied = 'true';
                event.currentTarget.src = FALLBACK_IMAGE;
              }}
            />
            <span className="wrestle-suggestion-name">{entity.name}</span>
            <small>{entity.entityType}</small>
          </button>)}</div>}
        </div>}
        {finished && <div className={`wrestle-result ${status}`}>
          <strong>{status === 'won' ? 'You got it!' : 'Better luck tomorrow!'}</strong>
          <span>The answer was {answer?.name}.</span>
        </div>}
        <div className="wrestle-rows">{[...guesses].reverse().map(guess => <GuessRow key={guess.id} guess={guess} answer={answer} />)}</div>
        <div className="wrestle-legend" aria-label="Guess result explanation">
          <div className="wrestle-legend-item no-match">No Match</div>
          <div className="wrestle-legend-item close">Close</div>
          <div className="wrestle-legend-item match">Match</div>
        </div>
        {guesses.length === 0 && !finished && <p className="wrestle-help">Each guess reveals how close you are across six categories.</p>}
      </>}
      {status && status !== 'won' && status !== 'lost' && <p className="wrestle-error">{status}</p>}
    </div>
  </section>;
}
