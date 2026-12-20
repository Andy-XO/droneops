import { useContext } from 'react';
import { AuthContext } from '../context/contexts.js';

export const useAuth = () => useContext(AuthContext);
