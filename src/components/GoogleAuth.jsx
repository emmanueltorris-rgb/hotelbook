import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

function GoogleAuth() {
  const navigate = useNavigate();
  const { signInWithGoogle } = useAuth();

  const handleGoogleSuccess = async () => {
    try {
      await signInWithGoogle();
      navigate('/');
    } catch (error) {
      console.error('Google login failed:', error);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleSuccess}
      className="w-full flex items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
    >
      Continue with Google
    </button>
  );
}

export default GoogleAuth;