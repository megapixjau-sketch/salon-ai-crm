import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Plus, Search, Filter, Calendar, ChevronLeft, ChevronRight, Today } from 'lucide-react';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Calendar } from '../components/calendar/Calendar';
import { AppointmentModal } from '../components/appointments/AppointmentModal';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

export function AgendaPage() {
  const queryClient = useQueryClient();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<'month' | 'week' | 'day'>('week');
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [professionalFilter, setProfessionalFilter] = useState<string>('all');

  // Fetch data
  const { data: appointments, isLoading: appointmentsLoading } = useQuery({
    queryKey: ['appointments', currentDate],
    queryFn: () => api.getAppointments({
      start_date: format(startOfMonth(currentDate), 'yyyy-MM-dd'),
      end_date: format(endOfMonth(currentDate), 'yyyy-MM-dd'),
    }),
  });

  const { data: professionals, isLoading: professionalsLoading } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => api.getProfessionals(),
  });

  const { data: services, isLoading: servicesLoading } = useQuery({
    queryKey: ['services'],
    queryFn: () => api.getServices({ active: true }),
  });

  const { data: clients, isLoading: clientsLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => api.getClients({ limit: 500 }),
  });

  // Mutations
  const createAppointmentMutation = useMutation({
    mutationFn: (data: any) => api.createAppointment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast.success('Agendamento criado com sucesso!');
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Erro ao criar agendamento');
    },
  });

  const updateAppointmentMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateAppointment(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast.success('Agendamento atualizado!');
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Erro ao atualizar agendamento');
    },
  });

  const deleteAppointmentMutation = useMutation({
    mutationFn: (id: string) => api.deleteAppointment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast.success('Agendamento excluído!');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Erro ao excluir agendamento');
    },
  });

  const confirmAppointmentMutation = useMutation({
    mutationFn: (id: string) => api.updateAppointment(id, { status: 'confirmed' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast.success('Agendamento confirmado!');
    },
  });

  const completeAppointmentMutation = useMutation({
    mutationFn: (id: string) => api.completeAppointment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast.success('Agendamento concluído!');
    },
  });

  // Helpers
  const navigateMonth = (amount: number) => {
    setCurrentDate(addMonths(currentDate, amount));
  };

  const navigateWeek = (amount: number) => {
    setCurrentDate(addWeeks(currentDate, amount));
  };

  const navigateDay = (amount: number) => {
    setCurrentDate(addDays(currentDate, amount));
  };

  const goToToday = () => setCurrentDate(new Date());

  const openCreateModal = (date?: Date) => {
    const targetDate = date || currentDate;
    setSelectedAppointment({
      scheduled_at: format(targetDate, "yyyy-MM-dd'T'HH:00"),
    });
    setIsModalOpen(true);
  };

  const openEditModal = (appointment: any) => {
    setSelectedAppointment(appointment);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setSelectedAppointment(null);
    setIsModalOpen(false);
  };

  const handleAppointmentClick = (appointment: any) => {
    openEditModal(appointment);
  };

  const handleDateSelect = (date: Date, dayAppointments: any[]) => {
    if (dayAppointments.length === 0 && !readOnly) {
      openCreateModal(date);
    }
  };

  const handleSubmit = async (data: any) => {
    if (selectedAppointment?.id) {
      await updateAppointmentMutation.mutateAsync({
        id: selectedAppointment.id,
        data,
      });
    } else {
      await createAppointmentMutation.mutateAsync(data);
    }
  };

  // Filter appointments for list view
  const filteredAppointments = appointments?.data?.filter((apt: any) => {
    if (searchTerm && !apt.client_name.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    if (statusFilter !== 'all' && apt.status !== statusFilter) {
      return false;
    }
    if (professionalFilter !== 'all' && apt.professional_id !== professionalFilter) {
      return false;
    }
    return true;
  }).sort((a: any, b: any) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()) || [];

  if (appointmentsLoading || professionalsLoading || servicesLoading || clientsLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Agenda</h1>
            <p className="text-gray-600">Gerencie seus agendamentos</p>
          </div>
          <Button disabled>Novo agendamento</Button>
        </div>
        <Card className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Agenda</h1>
          <p className="text-gray-600">Gerencie seus agendamentos</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={goToToday}>
            <Today className="w-4 h-4 mr-1" /> Hoje
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4 mr-2" />
            Novo agendamento
          </Button>
        </div>
      </div>

      {/* View Switcher & Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          {/* View switcher */}
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            {(['month', 'week', 'day'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  view === v
                    ? 'bg-white text-primary-700 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {v === 'month' && 'Mês'}
                {v === 'week' && 'Semana'}
                {v === 'day' && 'Dia'}
              </button>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Buscar cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-64 pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <Select.Option value="all">Todos</Select.Option>
              <Select.Option value="pending">Pendente</Select.Option>
              <Select.Option value="confirmed">Confirmado</Select.Option>
              <Select.Option value="completed">Concluído</Select.Option>
              <Select.Option value="cancelled">Cancelado</Select.Option>
              <Select.Option value="no_show">Não compareceu</Select.Option>
            </Select>
            <Select value={professionalFilter} onValueChange={setProfessionalFilter}>
              <Select.Option value="all">Todos profissionais</Select.Option>
              {professionals?.data?.map((p: any) => (
                <Select.Option key={p.id} value={p.id}>{p.name}</Select.Option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {/* Calendar */}
      <div className="flex-1">
        <Calendar
          appointments={appointments?.data || []}
          professionals={professionals?.data || []}
          selectedDate={currentDate}
          view={view}
          onViewChange={setView}
          onDateSelect={handleDateSelect}
          onAppointmentClick={handleAppointmentClick}
          onCreateAppointment={openCreateModal}
          professionals={professionals?.data || []}
        />
      </div>

      {/* Appointments List (for day/week views) */}
      {(view === 'day' || view === 'week') && (
        <Card>
          <CardHeader>
            <CardTitle>
              {view === 'day' ? 'Agendamentos do Dia' : 'Agendamentos da Semana'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filteredAppointments.length === 0 ? (
              <p className="text-center text-gray-500 py-8">Nenhum agendamento encontrado</p>
            ) : (
              <div className="space-y-3">
                {filteredAppointments.map((apt: any) => (
                  <div
                    key={apt.id}
                    className="flex items-center gap-4 p-3 bg-white rounded-lg border border-gray-200 hover:border-primary-200 transition-colors"
                    onClick={() => openEditModal(apt)}
                  >
                    <div className={`w-1 h-10 rounded-l-lg ${getStatusColor(apt.status)}`} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900">{apt.client_name}</p>
                      <p className="text-sm text-gray-500 flex items-center gap-2">
                        <span>{format(new Date(apt.scheduled_at), 'dd/MM/yyyy HH:mm', { locale: ptBR })}</span>
                        <span className="text-gray-300">•</span>
                        <span>{apt.service_name}</span>
                        <span className="text-gray-300">•</span>
                        <span>{apt.professional_name}</span>
                      </p>
                    </div>
                    <Badge variant={apt.status === 'confirmed' ? 'success' : apt.status === 'pending' ? 'warning' : 'gray'} size="sm">
                      {apt.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Modal component would be imported
function AppointmentModal() { return null; }

// Helpers
function getStatusColor(status: string): string {
  switch (status) {
    case 'confirmed': return 'bg-green-500';
    case 'pending': return 'bg-yellow-500';
    case 'cancelled': return 'bg-red-500';
    case 'completed': return 'bg-gray-500';
    case 'no_show': return 'bg-red-700';
    default: return 'bg-gray-400';
  }
}

// Import missing functions
import { addMonths, addWeeks, addDays, startOfMonth, endOfMonth, format, startOfWeek, endOfWeek, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';