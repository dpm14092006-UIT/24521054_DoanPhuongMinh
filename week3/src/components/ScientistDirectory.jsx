import { useId, useRef, useState } from 'react';
import { SMART_PEOPLE } from '../data/smartPeople.js';
import './ScientistDirectory.css';

export function ScientistDirectory({ initialData = SMART_PEOPLE }) {
  const searchId = useId();
  const minimumIqId = useId();
  const sortId = useId();
  const searchRef = useRef(null);

  const [people, setPeople] = useState(() => [...initialData]);
  const [query, setQuery] = useState('');
  const [minIq, setMinIq] = useState(160);
  const [sortBy, setSortBy] = useState('iq-desc');

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visiblePeople = people
    .filter((person) => (
      person.name.toLocaleLowerCase().includes(normalizedQuery)
      && person.iq >= minIq
    ))
    .toSorted((first, second) => (
      sortBy === 'iq-desc'
        ? second.iq - first.iq
        : first.age - second.age
    ));

  function handleDelete(id) {
    setPeople((currentPeople) => currentPeople.filter((person) => person.id !== id));
    searchRef.current?.focus();
  }

  function handleReset() {
    setPeople([...initialData]);
    setQuery('');
    setMinIq(160);
    setSortBy('iq-desc');
    searchRef.current?.focus();
  }

  return (
    <section className="directory" aria-labelledby="directory-title">
      <header className="directory-heading">
        <h2 id="directory-title">Scientist &amp; Pioneer Directory</h2>
        <p>Filter and sort the visible results from the current directory.</p>
      </header>

      <form className="filters" role="search" onSubmit={(event) => event.preventDefault()}>
        <fieldset className="filter-field">
          <label htmlFor={searchId}>Search by name</label>
          <input
            ref={searchRef}
            id={searchId}
            type="search"
            placeholder="Enter scientist name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </fieldset>

        <fieldset className="filter-field">
          <label htmlFor={minimumIqId}>Minimum IQ</label>
          <input
            id={minimumIqId}
            type="number"
            min="0"
            step="1"
            value={minIq}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              setMinIq(Number.isNaN(value) ? 0 : value);
            }}
          />
        </fieldset>

        <fieldset className="filter-field">
          <label htmlFor={sortId}>Sort by</label>
          <select id={sortId} value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="iq-desc">IQ: High to Low</option>
            <option value="age-asc">Age: Youngest First</option>
          </select>
        </fieldset>
      </form>

      <p className="result-count" role="status" aria-live="polite" aria-atomic="true">
        Found {visiblePeople.length} of {people.length} pioneers
      </p>

      {visiblePeople.length === 0 ? (
        <p className="empty-message">No matching scientists found.</p>
      ) : (
        <ul className="scientist-list">
          {visiblePeople.map((person) => (
            <li key={person.id}>
              <article className="scientist-card">
                <header className="scientist-card__heading">
                  <h3>{person.name}</h3>
                  <span className="iq-badge">IQ {person.iq}</span>
                </header>
                <p className="person-age">Age: {person.age}</p>
                <button
                  type="button"
                  className="delete-button"
                  aria-label={`Delete ${person.name}`}
                  onClick={() => handleDelete(person.id)}
                >
                  Delete
                </button>
              </article>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="reset-button" onClick={handleReset}>
        Reset directory
      </button>
    </section>
  );
}
