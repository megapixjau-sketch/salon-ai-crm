import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export function LoginPage() {
  const { login, verifyToken } = useAuth();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Digite seu e-mail');
      return;
    }

    setIsLoading(true);
    try {
      // Solicitar magic link
      await api.requestMagicLink(email.trim());
      toast.success('Link mágico enviado! Verifique seu e-mail.');

      // Em desenvolvimento, redirecionar após delay
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 2000);
    } catch (error) {
      toast.error('Erro ao enviar link. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-600 to-pink-600 flex items-center justify-center mb-6">
            <span className="text-white text-2xl font-bold">SB</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Salon AI CRM</h1>
          <p className="mt-2 text-gray-600">
            Sistema de gestão para salão de manicure
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="email" className="label">
                E-mail
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input pl-10"
                  placeholder="seu@email.com"
                  disabled={isLoading}
                />
              </div>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoading || !email.trim()}
              className="btn-primary w-full py-3"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Enviando...
                </span>
              ) : (
                'Receber link mágico por e-mail'
              )}
            </button>
          </div>
        </form>

        <div className="text-center text-sm text-gray-500">
          <p>Ao continuar, você concorda com nossos</p>
          <div className="flex justify-center gap-4 mt-1">
            <a href="#" className="text-primary-600 hover:underline">Termos de Uso</a>
            <a href="#" className="text-primary-600 hover:underline">Política de Privacidade</a>
          </div>
        </div>

        <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-600">
          <p className="font-medium text-gray-900 mb-2">Modo Desenvolvimento</p>
          <p>Em produção, um link mágico será enviado para o e-mail informado.</p>
          <p className="mt-2">Para testar, use qualquer e-mail e clique em "Entrar" após enviar.</p>
        </div>
      </div>
    </div>
  );
}