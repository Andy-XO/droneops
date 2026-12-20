import { useRef, useState } from 'react';
import { validate } from '../utils/validation.js';

/** Form state, with problems found here or by the API shown beside their fields. */
export const useForm = ({ initialValues, rules, onSubmit }) => {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // State updates too late to stop a fast double click; a ref does not.
  const inFlight = useRef(false);

  const handleChange = ({ target: { name, value } }) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const showErrors = (form, found) => {
    setErrors(found);
    [...form.elements].find(({ name }) => found[name])?.focus();
  };

  const showFailure = (form, error) => {
    const reported = Object.entries(error.fieldErrors ?? {});
    const known = reported.filter(([name]) => name in values);
    showErrors(form, Object.fromEntries(known));
    // Anything that cannot be shown beside a field is shown above the buttons.
    if (known.length === 0 || known.length < reported.length) setFormError(error.message);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (inFlight.current) return;

    const form = event.currentTarget;
    const found = validate(values, rules);
    setFormError('');
    showErrors(form, found);
    if (Object.keys(found).length > 0) return;

    inFlight.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } catch (error) {
      showFailure(form, error);
    } finally {
      inFlight.current = false;
      setIsSubmitting(false);
    }
  };

  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: handleChange,
  });

  return { field, formError, isSubmitting, handleSubmit };
};
