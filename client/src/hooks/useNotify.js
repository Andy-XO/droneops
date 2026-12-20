import { useContext } from 'react';
import { NotifyContext } from '../context/contexts.js';

/** Returns notify(message, kind), where kind is "success" or "error". */
export const useNotify = () => useContext(NotifyContext);
