import React from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { MoreVertical, Edit, Trash2, CheckCircle, XCircle, Clock } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import type { AppointmentWithDetails } from '@salon-crm/shared/types/api';

interface AppointmentCardProps {
  appointment: any;
  compact?: boolean;
  onEdit?: (apt: any) => void;
  onDelete?: (id: string) => void;
  onConfirm?: (id: string) => void;
  onComplete?: (id: string) => void;
}

const statusConfig: Record<string, { label: string; variant: 'primary' | 'success' | 'warning' | 'danger' | 'gray' }> = {
  pending: { label: 'Pendente', variant: 'warning' },
  confirmed: { label: 'Confirmado', variant: 'success' },
  cancelled: { label: 'Cancelado', variant: 'danger' },
  completed: { label: 'Concluído', variant: 'gray' },
  no_show: { label: 'Não compareceu', variant: 'danger' },
};

export function AppointmentCard({
  appointment,
  compact = false,
  onEdit,
  onDelete,
  onConfirm,
  onComplete,
}: AppointmentCardProps) {
  const status = statusConfig[appointment.status] || { label: appointment.status, variant: 'gray' };
  const time = format(new Date(appointment.scheduled_at), 'HH:mm', { locale: require('date-fns/locale/ptBR') });
  const date = format(new Date(appointment.scheduled_at), 'dd/MM', { locale: require('date-fns/locale/ptBR') });

  if (compact) {
    return (
      <div className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 hover:border-primary-200 transition-colors">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-8 rounded-l-lg ${getStatusColor(appointment.status)}`} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{appointment.client_name}</p>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <span className="w-3 h-3" />
              {appointment.service_name} • {time}
            </p>
          </div>
        </div>
        <Badge variant={status.variant} size="sm">{status.label}</Badge>
      </div>
    );
  }

  return (
    <Card className="p-4 hover:border-primary-200 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${getStatusBg(appointment.status)}`}>
              <span className="text-xl font-bold text-white">
                {appointment.client_name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-medium text-gray-900 truncate">{appointment.client_name}</p>
              <p className="text-sm text-gray-500 flex items-center gap-2">
                <span className="flex items-center gap-1">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {format(new Date(appointment.scheduled_at), 'dd/MM/yyyy HH:mm', { locale: require('date-fns/locale/ptBR') })}
                </span>
                <span className="text-gray-300">•</span>
                <span className="flex items-center gap-1">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 12s3 3 3 3 3-3 3-3a7.001 7.001 0 00-1.343-4.343z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {appointment.service_name}
                </span>
              </p>
            </div>
          </div>

          {appointment.professional_name && (
            <p className="mt-2 text-sm text-gray-500 flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h18a7 7 0 00-7-7z" />
              </svg>
              {appointment.professional_name}
            </p>
          )}

          {appointment.notes && (
            <p className="mt-2 text-sm text-gray-500 italic bg-gray-50 px-3 py-2 rounded-lg">
              {appointment.notes}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          <Badge variant={status.variant} size="md">{status.label}</Badge>

          <div className="flex items-center gap-1">
            {appointment.status === 'pending' && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  className="w-auto"
                  onClick={() => onConfirm?.(appointment.id)}
                >
                  Confirmar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700"
                  onClick={() => onDelete?.(appointment.id)}
                >
                  Cancelar
                </Button>
              </>
            )}

            {appointment.status === 'confirmed' && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onComplete?.(appointment.id)}
                >
                  Concluir
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-orange-600 hover:text-orange-700"
                  onClick={() => onEdit?.(appointment)}
                >
                  Editar
                </Button>
              </>
            )}

            {appointment.status === 'completed' && (
              <Button variant="ghost" size="sm" onClick={() => onEdit?.(appointment)}>
                Ver detalhes
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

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

function getStatusBg(status: string): string {
  switch (status) {
    case 'confirmed': return 'bg-green-100';
    case 'pending': return 'bg-yellow-100';
    case 'cancelled': return 'bg-red-100';
    case 'completed': return 'bg-gray-100';
    case 'no_show': return 'bg-red-100';
    default: return 'bg-gray-100';
  }
}