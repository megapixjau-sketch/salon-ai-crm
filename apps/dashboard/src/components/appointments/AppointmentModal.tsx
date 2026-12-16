import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { X, Calendar, Clock, User, Scissors, CreditCard, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Input';
import { Modal } from '../ui/Modal';
import type { AppointmentWithDetails } from '@salon-crm/shared/types/api';

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment?: AppointmentWithDetails | null;
  professionals: Array<{ id: string; name: string; color: string }>;
  services: Array<{ id: string; name: string; duration_min: number; price_cents: number; color: string }>;
  clients: Array<{ id: string; name: string; phone: string }>;
  onSubmit: (data: any) => Promise<void>;
  isLoading?: boolean;
}

export function AppointmentModal({
  isOpen,
  onClose,
  appointment,
  professionals,
  services,
  clients,
  onSubmit,
  isLoading = false,
}: AppointmentModalProps) {
  const [formData, setFormData] = useState({
    client_id: '',
    professional_id: '',
    service_id: '',
    scheduled_at: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showClientModal, setShowClientModal] = useState(false);
  const [newClient, setNewClient] = useState({ name: '', phone: '', email: '', birth_date: '' });

  const queryClient = useQueryClient();

  // Reset form when opening/closing
  useEffect(() => {
    if (isOpen && appointment) {
      setFormData({
        client_id: appointment.client_id || '',
        professional_id: appointment.professional_id || '',
        service_id: appointment.service_id || '',
        scheduled_at: appointment.scheduled_at ? format(new Date(appointment.scheduled_at), "yyyy-MM-dd'T'HH:mm") : '',
        notes: appointment.notes || '',
      });
    } else if (isOpen && !appointment) {
      // Default to next 30-min slot
      const now = new Date();
      now.setMinutes(Math.ceil(now.getMinutes() / 30) * 30);
      setFormData({
        client_id: '',
        professional_id: '',
        service_id: '',
        scheduled_at: format(now, "yyyy-MM-dd'T'HH:mm"),
        notes: '',
      });
    } else {
      setFormData({
        client_id: '',
        professional_id: '',
        service_id: '',
        scheduled_at: '',
        notes: '',
      });
    }
    setErrors({});
  }, [isOpen, appointment]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.client_id) newErrors.client_id = 'Selecione um cliente';
    if (!formData.professional_id) newErrors.professional_id = 'Selecione um profissional';
    if (!formData.service_id) newErrors.service_id = 'Selecione um serviço';
    if (!formData.scheduled_at) newErrors.scheduled_at = 'Selecione data e hora';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      await onSubmit({
        ...formData,
        id: appointment?.id,
      });
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.name || !newClient.phone) {
      toast.error('Nome e telefone são obrigatórios');
      return;
    }

    try {
      const response = await api.createClient(newClient);
      if (response.success) {
        toast.success('Cliente criado!');
        setShowClientModal(false);
        setNewClient({ name: '', phone: '', email: '', birth_date: '' });
        // Refresh clients list would be ideal here
      }
    } catch (error) {
      toast.error('Erro ao criar cliente');
    }
  };

  const selectedService = services.find(s => s.id === formData.service_id);
  const selectedProfessional = professionals.find(p => p.id === formData.professional_id);
  const selectedClient = clients.find(c => c.id === formData.client_id);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={appointment ? 'Editar Agendamento' : 'Novo Agendamento'}
      size="lg"
      closeOnOverlayClick={false}
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Cliente */}
        <div>
          <label className="label">Cliente *</label>
          <div className="flex gap-2">
            <Select
              value={formData.client_id}
              onValueChange={(v) => setFormData({ ...formData, client_id: v })}
              options={clients.map(c => ({ value: c.id, label: `${c.name} - ${c.phone}` }))}
              placeholder="Selecione ou cadastre novo"
              error={errors.client_id}
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowClientModal(true)}
              className="h-10"
            >
              +
            </Button>
          </div>
          {errors.client_id && <p className="mt-1 text-sm text-red-600">{errors.client_id}</p>}
        </div>

        {/* Profissional */}
        <div>
          <label className="label">Profissional *</label>
          <Select
            value={formData.professional_id}
            onValueChange={(v) => setFormData({ ...formData, professional_id: v })}
            options={professionals.map(p => ({ value: p.id, label: p.name }))}
            placeholder="Selecione o profissional"
            error={errors.professional_id}
          />
          {errors.professional_id && <p className="mt-1 text-sm text-red-600">{errors.professional_id}</p>}
        </div>

        {/* Serviço */}
        <div>
          <label className="label">Serviço *</label>
          <Select
            value={formData.service_id}
            onValueChange={(v) => setFormData({ ...formData, service_id: v })}
            options={services.map(s => ({
              value: s.id,
              label: `${s.name} - ${(s.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} (${s.duration_min}min)`
            }))}
            placeholder="Selecione o serviço"
            error={errors.service_id}
          />
          {errors.service_id && <p className="mt-1 text-sm text-red-600">{errors.service_id}</p>}

          {/* Service info */}
          {selectedService && (
            <div className="mt-2 p-3 bg-gray-50 rounded-lg flex items-center gap-4 text-sm text-gray-600">
              <span><Scissors className="w-4 h-4 mr-1" /> {selectedService.duration_min} min</span>
              <span><CreditCard className="w-4 h-4 mr-1" /> {(selectedService.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
            </div>
          )}
        </div>

        {/* Data e Hora */}
        <div>
          <label className="label">Data e Hora *</label>
          <Input
            type="datetime-local"
            value={formData.scheduled_at}
            onChange={(e) => setFormData({ ...formData, scheduled_at: e.target.value })}
            error={errors.scheduled_at}
          />
          {errors.scheduled_at && <p className="mt-1 text-sm text-red-600">{errors.scheduled_at}</p>}
        </div>

        {/* Observações */}
        <div>
          <label className="label">Observações</label>
          <Textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Observações internas (ex: alergias, preferências, sinal pago...)"
            rows={3}
          />
        </div>

        {/* Resumo */}
        {selectedService && selectedProfessional && selectedClient && (
          <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
            <h4 className="font-medium text-primary-900 mb-3">Resumo do Agendamento</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div><span className="text-gray-600">Cliente:</span> <span className="font-medium">{selectedClient?.name}</span></div>
              <div><span className="text-gray-600">Profissional:</span> <span className="font-medium">{selectedProfessional?.name}</span></div>
              <div><span className="text-gray-600">Serviço:</span> <span className="font-medium">{selectedService?.name}</span></div>
              <div><span className="text-gray-600">Data/Hora:</span> <span className="font-medium">{formData.scheduled_at ? new Date(formData.scheduled_at).toLocaleString('pt-BR') : '-'}</span></div>
              <div><span className="text-gray-600">Duração:</span> <span className="font-medium">{selectedService.duration_min} min</span></div>
              <div><span className="text-gray-600">Valor:</span> <span className="font-medium">{(selectedService.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" loading={isLoading}>
            {isLoading ? 'Salvando...' : appointment ? 'Atualizar' : 'Criar Agendamento'}
          </Button>
        </div>
      </form>

      {/* Create Client Modal */}
      <Modal
        isOpen={showClientModal}
        onClose={() => setShowClientModal(false)}
        title="Novo Cliente"
        size="md"
      >
        <form onSubmit={handleCreateClient} className="space-y-4">
          <Input
            label="Nome *"
            value={newClient.name}
            onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
            placeholder="Nome completo"
            required
          />
          <Input
            label="Telefone *"
            type="tel"
            value={newClient.phone}
            onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
            placeholder="(11) 99999-9999"
            required
          />
          <Input
            label="E-mail"
            type="email"
            value={newClient.email}
            onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
            placeholder="email@exemplo.com"
          />
          <Input
            label="Data de Nascimento"
            type="date"
            value={newClient.birth_date}
            onChange={(e) => setNewClient({ ...newClient, birth_date: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <Button type="button" variant="ghost" onClick={() => setShowClientModal(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Criar Cliente
            </Button>
          </div>
        </form>
      </Modal>
    </Modal>
  );
}