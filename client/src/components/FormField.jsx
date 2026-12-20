import { useId } from 'react';

/** A labelled control with its hint and error tied to it for screen readers. */
export const FormField = ({ label, hint, error, optional, as: Control = 'input', ...control }) => {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="field-optional"> (optional)</span>}
      </label>
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={described || undefined}
        {...control}
      />
      {hint && (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
};

/** The form-level problem, if any, above the buttons. */
export const FormActions = ({ error, children }) => (
  <>
    {error && (
      <p className="form-error" role="alert">
        {error}
      </p>
    )}
    <div className="actions">{children}</div>
  </>
);
