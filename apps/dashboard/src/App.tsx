import React, { useEffect } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { api } from './services/api';
import { Layout } from './components/layout/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AgendaPage } from './pages/AgendaPage';
import { ClientesPage } from './pages/ClientesPage';
import { FinanceiroPage } from './pages/FinanceiroPage';
import { ServicosPage } from './pages/ServicosPage';
import { RelatoriosPage } from './pages/RelatoriosPage';
import { IAChatPage } from './pages/IAChatPage';
import { ConfigPage } from './pages/ConfigPage';

function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/clientes" element={<ClientesPage />} />
        <Route path="/financeiro" element={<FinanceiroPage />} />
        <Route path="/servicos" element={<ServicosPage />} />
        <Route path="/relatorios" element={<RelatoriosPage />} />
        <Route path="/ia-chat" element={<IAChatPage />} />
        <Route path="/config" element={<ProtectedRoute adminOnly><ConfigPage /></ProtectedRoute>} />
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  const { token, verifyToken } = useAuth();

  useEffect(() => {
    if (token) {
      api.setToken(token);
      verifyToken(token).catch(() => {
        localStorage.removeItem('auth_token');
        window.location.href = '/login';
      });
    }
  }, [token, verifyToken]);

  return <AppRoutes />;
}