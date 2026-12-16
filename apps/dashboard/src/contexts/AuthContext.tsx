import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

interface User {
  id: string;
  role: 'admin' | 'professional';
  professional_id: string;
  name: string;
  email?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string) => Promise<void>;
  verifyToken: (token: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('auth_token'));
  const [isLoading, setIsLoading] = useState(true);

  // Verificar token ao carregar
  useEffect(() => {
    const storedToken = localStorage.getItem('auth_token');
    if (storedToken) {
      verifyToken(storedToken).catch(() => {
        localStorage.removeItem('auth_token');
        setToken(null);
        setUser(null);
      });
    } else {
      setIsLoading(false);
    }
  }, []);

  const verifyToken = useCallback(async (authToken: string) => {
    try {
      const response = await api.get('/auth/verify', {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (response.success) {
        setUser(response.data.user);
        setToken(authToken);
        localStorage.setItem('auth_token', authToken);
      } else {
        throw new Error('Token inválido');
      }
    } catch {
      throw new Error('Falha na verificação');
    }
  }, []);

  const login = async (email: string) => {
    setIsLoading(true);
    try {
      // Solicitar magic link
      await api.post('/auth/magic-link', { email });

      // Em produção, aqui aguardaria o usuário clicar no link
      // Para desenvolvimento, simulamos verificação direta
      // TODO: Implementar fluxo real de magic link

      toast.info('Link mágico enviado! Verifique seu e-mail.');
    } catch (error) {
      toast.error('Erro ao enviar link mágico');
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('auth_token');
  };

  const value = {
    user,
    token,
    isLoading,
    login,
    verifyToken,
    logout,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}

// Toast temporário para login (será substituído pelo sonner)
const toast = {
  info: (msg: string) => console.info(msg),
  error: (msg: string) => console.error(msg),
  success: (msg: string) => console.log(msg),
};