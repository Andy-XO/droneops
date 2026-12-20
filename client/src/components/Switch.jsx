/** Picks one of a few views. Options are given as { value: label }. */
export const Switch = ({ label, options, value, onChange }) => (
  <div className="switch" role="group" aria-label={label}>
    {Object.entries(options).map(([option, text]) => (
      <button
        key={option}
        type="button"
        aria-pressed={option === value}
        onClick={() => onChange(option)}
      >
        {text}
      </button>
    ))}
  </div>
);
