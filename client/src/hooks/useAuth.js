import { useAuthContext } from '../context/AuthContext.jsx';

/** Convenience hook for auth state and actions. */
export const useAuth = () => useAuthContext();

export default useAuth;
