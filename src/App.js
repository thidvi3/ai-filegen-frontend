import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import styled from 'styled-components';

// -----------------------------
// Simple AuthContext (token in localStorage)
// -----------------------------
const AuthContext = createContext(null);

function useAuth() {
  return useContext(AuthContext);
}

function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  }, [token]);

  useEffect(() => {
    if (user) localStorage.setItem('user', JSON.stringify(user));
    else localStorage.removeItem('user');
  }, [user]);

  const login = async (email, password) => {
    const res = await axios.post('/api/auth/login', { email, password });
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data;
  };

  const signup = async (name, email, password) => {
    const res = await axios.post('/api/auth/signup', { name, email, password });
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const value = { token, user, login, signup, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// -----------------------------
// API helper that attaches token
// -----------------------------
const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = 'Bearer ' + t;
  return cfg;
});

// -----------------------------
// UI Components
// -----------------------------
function Topbar() {
  const auth = useAuth();
  const navigate = useNavigate();
  return (
    <StyledHeader>
      <LogoContainer>
        <LogoText>AI FileGen</LogoText>
        <LogoSubtitle>Generate & organize files using AI</LogoSubtitle>
      </LogoContainer>
      <StyledNav>
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/history">History</NavLink>
        {auth.user ? (
          <UserContainer>
            <UserName>{auth.user.name}</UserName>
            <LogoutButton
              onClick={() => {
                auth.logout();
                navigate('/login');
              }}
            >
              Logout
            </LogoutButton>
          </UserContainer>
        ) : (
          <SignInLink to="/login">Sign in</SignInLink>
        )}
      </StyledNav>
    </StyledHeader>
  );
}

function Footer() {
  return (
    <StyledFooter>
      Built with ❤ • AI‑Powered File Generator • © {new Date().getFullYear()}
    </StyledFooter>
  );
}

// -----------------------------
// Pages: Login & Signup
// -----------------------------
function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await auth.login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err?.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageContainer>
      <AuthCard>
        <AuthTitle>Sign in</AuthTitle>
        <AuthSubtitle>Welcome back — sign in to access your dashboard.</AuthSubtitle>
        {error && <AuthError>{error}</AuthError>}
        <AuthForm onSubmit={submit}>
          <AuthInput required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" />
          <AuthInput required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" />
          <AuthButton disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</AuthButton>
        </AuthForm>
        <AuthFooter>Don't have an account? <AuthLink to="/signup">Create one</AuthLink></AuthFooter>
      </AuthCard>
    </AuthPageContainer>
  );
}

function SignupPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await auth.signup(name, email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err?.response?.data?.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageContainer>
      <AuthCard>
        <AuthTitle>Create account</AuthTitle>
        <AuthSubtitle>Start creating files with AI — free trial included.</AuthSubtitle>
        {error && <AuthError>{error}</AuthError>}
        <AuthForm onSubmit={submit}>
          <AuthInput required type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Full name" />
          <AuthInput required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" />
          <AuthInput required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" />
          <AuthButton disabled={loading}>{loading ? 'Creating...' : 'Create account'}</AuthButton>
        </AuthForm>
        <AuthFooter>Already have an account? <AuthLink to="/login">Sign in</AuthLink></AuthFooter>
      </AuthCard>
    </AuthPageContainer>
  );
}

// -----------------------------
// Protected route wrapper
// -----------------------------
function PrivateRoute({ children }) {
  const auth = useAuth();
  if (!auth.token) return <Navigate to="/login" replace />;
  return children;
}

// -----------------------------
// Dashboard: Upload & generate
// -----------------------------
function DashboardPage() {
  const [file, setFile] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!file && !prompt) return setMessage('Upload a file or enter a prompt.');
    setLoading(true);
    setMessage(null);
    try {
      const form = new FormData();
      if (file) form.append('file', file);
      form.append('prompt', prompt);

      const res = await api.post('/generate', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMessage(res.data.message || 'File generated successfully.');
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Generation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageMain>
      <DashboardGrid>
        <MainContentCard>
          <SectionTitle>Generate a file</SectionTitle>
          <SectionSubtitle>Upload a source file (optional) and/or type a prompt for the AI to generate content.</SectionSubtitle>

          <StyledForm onSubmit={submit}>
            <div>
              <FormLabel>File (optional)</FormLabel>
              <input type="file" onChange={e => setFile(e.target.files?.[0] ?? null)} />
            </div>
            <div>
              <FormLabel>Prompt</FormLabel>
              <StyledTextarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="E.g. Create a professional resume from the uploaded details" />
            </div>
            <ButtonContainer>
              <PrimaryButton disabled={loading}>{loading ? 'Generating...' : 'Generate'}</PrimaryButton>
              <SecondaryButton type="button" onClick={() => { setFile(null); setPrompt(''); setMessage(null); }}>Reset</SecondaryButton>
            </ButtonContainer>
            {message && <FormMessage>{message}</FormMessage>}
          </StyledForm>
        </MainContentCard>

        <AsideCard>
          <AsideTitle>Quick actions</AsideTitle>
          <AsideContent>
            <div>• Check generation history in the <AuthLink to="/history">History</AuthLink>.</div>
            <div>• Use templates to speed up generation (add templates on the backend).</div>
          </AsideContent>
        </AsideCard>
      </DashboardGrid>

      <ActivityCard>
        <AsideTitle>Recent activity</AsideTitle>
        <RecentActivity />
      </ActivityCard>
    </PageMain>
  );
}

function RecentActivity() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let mounted = true;
    api.get('/history?limit=5').then(res => {
      if (mounted) setItems(res.data.items || []);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  if (!items.length) return <EmptyMessage>No recent activity.</EmptyMessage>;
  
  return (
    <ActivityList>
      {items.map(it => (
        <ActivityItem key={it.id}>
          <div>
            <ItemTitle>{it.title || it.filename || 'Generated file'}</ItemTitle>
            <ItemSubtitle>{new Date(it.createdAt).toLocaleString()}</ItemSubtitle>
          </div>
          <ItemActions>
            <DownloadLink href={it.downloadUrl} target="_blank" rel="noreferrer">Download</DownloadLink>
            <OpenLink to="/history">Open</OpenLink>
          </ItemActions>
        </ActivityItem>
      ))}
    </ActivityList>
  );
}

// -----------------------------
// History page
// -----------------------------
function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.get('/history').then(res => {
      if (mounted) setHistory(res.data.items || []);
    }).catch(() => {}).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (loading) return <PageMain>Loading...</PageMain>;

  return (
    <PageMain>
      <HistoryCard>
        <SectionTitle style={{ marginBottom: '1rem' }}>Generation history</SectionTitle>
        {history.length === 0 ? (
          <EmptyMessage>No history yet. Generate a file to see entries here.</EmptyMessage>
        ) : (
          <HistoryList>
            {history.map(item => (
              <HistoryItem key={item.id}>
                <div>
                  <ItemTitle>{item.title || item.filename || 'Generated file'}</ItemTitle>
                  <ItemSubtitle>{new Date(item.createdAt).toLocaleString()}</ItemSubtitle>
                </div>
                <ItemActions>
                  <DownloadLink href={item.downloadUrl} target="_blank" rel="noreferrer">Download</DownloadLink>
                </ItemActions>
              </HistoryItem>
            ))}
          </HistoryList>
        )}
      </HistoryCard>
    </PageMain>
  );
}

// -----------------------------
// Root App and routing
// -----------------------------
export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppContainer>
          <Topbar />
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />

            <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
            <Route path="/history" element={<PrivateRoute><HistoryPage /></PrivateRoute>} />

            <Route path="*" element={
              <PageMain>
                Page not found — <AuthLink to="/dashboard">Go home</AuthLink>
              </PageMain>
            } />
          </Routes>
          <Footer />
        </AppContainer>
      </AuthProvider>
    </Router>
  );
}

// -----------------------------------------------------------------
// STYLED COMPONENTS
// -----------------------------------------------------------------

// --- App, Layout, and Page ---

const AppContainer = styled.div`
  min-height: 100vh;
  background: linear-gradient(to bottom, #f9fafb, #ffffff);
  color: #334155;
`;

const PageMain = styled.main`
  padding: 1.5rem;
`;

const EmptyMessage = styled.div`
  font-size: 0.875rem;
  color: #64748b;
`;

// --- Topbar ---

const StyledHeader = styled.header`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.5rem;
  background-color: rgba(255, 255, 255, 0.6);
  box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  backdrop-filter: blur(4px);
`;

const LogoContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
`;

const LogoText = styled.div`
  font-size: 1.5rem;
  font-weight: 800;
  color: #4f46e5;
`;

const LogoSubtitle = styled.div`
  font-size: 0.875rem;
  color: #64748b;
`;

const StyledNav = styled.nav`
  display: flex;
  align-items: center;
  gap: 1rem;
`;

const NavLink = styled(Link)`
  font-size: 0.875rem;
  color: #334155;
  text-decoration: none;
  &:hover {
    color: #4f46e5;
  }
`;

const UserContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
`;

const UserName = styled.div`
  font-size: 0.875rem;
  color: #374151;
`;

const LogoutButton = styled.button`
  padding: 0.25rem 0.75rem;
  border-radius: 0.375rem;
  border: 1px solid #e5e7eb;
  font-size: 0.875rem;
  cursor: pointer;
  background: white;
  &:hover {
    background: #f9fafb;
  }
`;

const SignInLink = styled(Link)`
  padding: 0.25rem 0.75rem;
  border-radius: 0.375rem;
  background-color: #4f46e5;
  color: white;
  font-size: 0.875rem;
  text-decoration: none;
  &:hover {
    background-color: #4338ca;
  }
`;

// --- Footer ---

const StyledFooter = styled.footer`
  padding: 1.5rem 0;
  text-align: center;
  font-size: 0.875rem;
  color: #64748b;
`;

// --- Auth Pages (Login/Signup) ---

const AuthPageContainer = styled.div`
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 1rem;
`;

const AuthCard = styled.div`
  max-width: 28rem;
  width: 100%;
  background-color: white;
  border: 1px solid #f1f5f9;
  border-radius: 1rem;
  box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
  padding: 2rem;
`;

const AuthTitle = styled.h2`
  font-size: 1.5rem;
  font-weight: 600;
  margin-bottom: 0.25rem;
`;

const AuthSubtitle = styled.p`
  font-size: 0.875rem;
  color: #64748b;
  margin-bottom: 1.5rem;
`;

const AuthError = styled.div`
  margin-bottom: 1rem;
  font-size: 0.875rem;
  color: #dc2626;
`;

const AuthForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const AuthInput = styled.input`
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  box-sizing: border-box; /* Important for width: 100% and padding */
`;

const AuthButton = styled.button`
  width: 100%;
  padding: 0.75rem 1rem;
  border-radius: 0.5rem;
  background-color: #4f46e5;
  color: white;
  font-weight: 500;
  border: none;
  cursor: pointer;
  
  &:disabled {
    background-color: #a5b4fc;
    cursor: not-allowed;
  }
`;

const AuthFooter = styled.div`
  margin-top: 1rem;
  font-size: 0.875rem;
  color: #475569;
`;

const AuthLink = styled(Link)`
  color: #4f46e5;
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
`;

// --- Dashboard ---

const DashboardGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  
  @media (min-width: 1024px) {
    grid-template-columns: repeat(3, 1fr);
  }
`;

const BaseCard = styled.div`
  background-color: white;
  border: 1px solid #f1f5f9;
  border-radius: 1rem;
  padding: 1.5rem;
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
`;

const MainContentCard = styled(BaseCard)`
  @media (min-width: 1024px) {
    grid-column: span 2 / span 2;
  }
`;

const AsideCard = styled(BaseCard)``;

const ActivityCard = styled(BaseCard)`
  margin-top: 2rem;
`;

const SectionTitle = styled.h3`
  font-size: 1.25rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
`;

const SectionSubtitle = styled.p`
  font-size: 0.875rem;
  color: #64748b;
  margin-bottom: 1rem;
`;

const StyledForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const FormLabel = styled.label`
  display: block;
  font-size: 0.875rem;
  font-weight: 500;
  margin-bottom: 0.25rem;
`;

const StyledTextarea = styled.textarea`
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  height: 9rem;
  font-family: inherit;
  box-sizing: border-box;
`;

const ButtonContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
`;

const PrimaryButton = styled.button`
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  background-color: #4f46e5;
  color: white;
  border: none;
  cursor: pointer;
  
  &:disabled {
    background-color: #a5b4fc;
    cursor: not-allowed;
  }
`;

const SecondaryButton = styled.button`
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
  background: white;
  cursor: pointer;
  
  &:hover {
    background: #f9fafb;
  }
`;

const FormMessage = styled.div`
  font-size: 0.875rem;
  color: #374151;
  margin-top: 0.5rem;
`;

const AsideTitle = styled.h4`
  font-size: 1.125rem;
  font-weight: 500;
  margin-bottom: 0.75rem;
`;

const AsideContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  font-size: 0.875rem;
  color: #475569;
`;

// --- History & Activity List ---

const ActivityList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  list-style: none;
  padding: 0;
`;

const ActivityItem = styled.li`
  padding: 0.75rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const ItemTitle = styled.div`
  font-size: 0.875rem;
  font-weight: 500;
`;

const ItemSubtitle = styled.div`
  font-size: 0.75rem;
  color: #64748b;
`;

const ItemActions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

const DownloadLink = styled.a`
  font-size: 0.875rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.375rem;
  text-decoration: none;
  color: #334155;
  
  &:hover {
    background: #f9fafb;
  }
`;

const OpenLink = styled(Link)`
  font-size: 0.875rem;
  padding: 0.25rem 0.75rem;
  border-radius: 0.375rem;
  background-color: #eef2ff;
  color: #4f46e5;
  text-decoration: none;
  
  &:hover {
    background-color: #e0e7ff;
  }
`;

// --- History Page ---
const HistoryCard = styled(BaseCard)``;

const HistoryList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const HistoryItem = styled.div`
  padding: 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
`;