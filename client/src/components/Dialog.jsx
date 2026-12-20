import { useId, useLayoutEffect, useRef, useState } from 'react';
import { FormActions } from './FormField.jsx';

/** A modal built on <dialog>, which handles focus, Escape and the page behind it. */
export const Dialog = ({ title, onClose, children }) => {
  const ref = useRef(null);
  const titleId = useId();

  // A layout effect, so that close() runs while the dialog is still on the page
  // and can hand focus back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onCancel={onClose}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
};

export const ConfirmDialog = ({ title, confirmLabel, onConfirm, onClose, children }) => {
  const [error, setError] = useState('');
  const [isWorking, setIsWorking] = useState(false);

  const confirm = async () => {
    setIsWorking(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(err.message);
      setIsWorking(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      {children}
      <FormActions error={error}>
        <button
          type="button"
          className="button button-danger"
          onClick={confirm}
          disabled={isWorking}
        >
          {confirmLabel}
        </button>
        <button type="button" className="button" onClick={onClose}>
          Cancel
        </button>
      </FormActions>
    </Dialog>
  );
};
