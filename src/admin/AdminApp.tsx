import { useEffect, useState } from 'react';
import { getToken, clearToken, apiCall } from './lib/api';
import { ThemeProvider } from './lib/ThemeContext';
import LoginPage from './components/LoginPage';
import Dashboard from './components/Dashboard';

export default function AdminApp() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checking, setChecking] = useState(() => !!getToken());

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setChecking(false);
      return;
    }
    let active = true;
    apiCall('/auth.php', { method: 'GET' })
      .then((res) => {
        if (!active) return;
        if (res && res.valid === true) {
          setIsLoggedIn(true);
        } else {
          clearToken();
          setIsLoggedIn(false);
        }
      })
      .catch(() => {
        if (!active) return;
        clearToken();
        setIsLoggedIn(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (checking) {
    return (
      <ThemeProvider>
        <div className="min-h-screen flex items-center justify-center text-sm text-slate-600 dark:text-slate-300">
          Memeriksa sesi admin...
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      {!isLoggedIn ? (
        <LoginPage onLogin={() => setIsLoggedIn(true)} />
      ) : (
        <Dashboard onLogout={() => { clearToken(); setIsLoggedIn(false); }} />
      )}
    </ThemeProvider>
  );
}
