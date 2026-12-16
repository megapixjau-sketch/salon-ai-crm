import React, { useState, useEffect, useMemo } from 'react';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, addDays, addWeeks, subWeeks, isSameDay, isSameMonth, isToday, addMonths, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Today, Calendar as CalendarIcon, Clock, User, MoreVertical } from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import type { AppointmentWithDetails } from '@salon-crm/shared/types/api';

interface CalendarProps {
  appointments: AppointmentWithDetails[];
  professionals: any[];
  selectedDate?: Date;
  onDateSelect?: (date: Date, appointments: AppointmentWithDetails[]) => void;
  onAppointmentClick?: (appointment: AppointmentWithDetails) => void;
  onCreateAppointment?: (date: Date) => void;
  view?: 'month' | 'week' | 'day';
  onViewChange?: (view: 'month' | 'week' | 'day') => void;
  readOnly?: boolean;
}

const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const monthNames = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export function Calendar({
  appointments,
  professionals,
  selectedDate = new Date(),
  onDateSelect,
  onAppointmentClick,
  onCreateAppointment,
  view = 'month',
  onViewChange,
  readOnly = false,
}: CalendarProps) {
  const [currentDate, setCurrentDate] = useState(selectedDate);
  const [currentView, setCurrentView] = useState(view);

  // Atualizar quando props mudam
  useEffect(() => {
    setCurrentDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    setCurrentView(view);
  }, [view]);

  const navigate = (amount: number, unit: 'day' | 'week' | 'month') => {
    switch (unit) {
      case 'day':
        setCurrentDate(addDays(currentDate, amount));
        break;
      case 'week':
        setCurrentDate(addWeeks(currentDate, amount));
        break;
      case 'month':
        setCurrentDate(addMonths(currentDate, amount));
        break;
    }
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // ============================================
  // MONTH VIEW
  // ============================================
  const renderMonthView = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

    const weeks = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1, 'month')}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <h2 className="text-xl font-semibold text-gray-900">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => navigate(1, 'month')}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToToday}>
              <Today className="w-4 h-4 mr-1" /> Hoje
            </Button>
            <Button variant="outline" size="sm" onClick={() => onViewChange?.('week')}>
              Semana
            </Button>
            <Button variant="outline" size="sm" onClick={() => onViewChange?.('day')}>
              Dia
            </Button>
          </div>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-gray-200">
          {dayNames.map((day) => (
            <div key={day} className="text-center py-2 text-xs font-medium text-gray-500 uppercase">
              {day}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const isCurrentMonth = isSameMonth(day, currentDate);
            const isTodayDate = isToday(day);
            const isSelected = selectedDate && isSameDay(day, selectedDate);

            const dayAppointments = appointments.filter((apt) =>
              isSameDay(new Date(apt.scheduled_at), day)
            );

            return (
              <div
                key={day.toISOString()}
                className={`relative min-h-[100px] p-2 border-r border-b border-gray-100 ${
                  !isCurrentMonth ? 'bg-gray-50' : ''
                } ${isTodayDate ? 'bg-primary-50' : ''} ${isSelected ? 'ring-2 ring-primary-500' : ''}
                ${!readOnly ? 'cursor-pointer hover:bg-gray-50' : ''}`}
                onClick={() => !readOnly && onDateSelect?.(day, dayAppointments)}
              >
                <div className={`flex items-center justify-center w-6 h-6 rounded-full text-sm font-medium mx-auto mb-1 ${
                  isTodayDate ? 'bg-primary-600 text-white' :
                  isSelected ? 'bg-primary-100 text-primary-700' :
                  'text-gray-900'
                }`}>
                  {format(day, 'd')}
                </div>

                {/* Appointments */}
                <div className="space-y-1">
                  {dayAppointments.slice(0, 3).map((apt) => (
                    <div
                      key={apt.id}
                      className="text-xs px-1 py-0.5 rounded truncate cursor-pointer hover:bg-opacity-90"
                      style={{ backgroundColor: apt.service_color + '20', color: apt.service_color }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAppointmentClick?.(apt);
                      }}
                    >
                      {format(new Date(apt.scheduled_at), 'HH:mm')} {apt.client_name}
                    </div>
                  ))}
                  {dayAppointments.length > 3 && (
                    <div className="text-xs text-center text-gray-500">
                      +{dayAppointments.length - 3} mais
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ============================================
  // WEEK VIEW
  // ============================================
  const renderWeekView = () => {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
    const weekEnd = endOfWeek(currentDate, { weekStartsOn: 0 });
    const days = eachDayOfInterval({ start: weekStart, end: weekEnd });

    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1, 'week')}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <h2 className="text-xl font-semibold text-gray-900">
              {format(weekStart, 'dd/MM', { locale: ptBR })} - {format(weekEnd, 'dd/MM/yyyy', { locale: ptBR })}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => navigate(1, 'week')}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToToday}>
              <Today className="w-4 h-4 mr-1" /> Hoje
            </Button>
            <Button variant="outline" size="sm" onClick={() => onViewChange?.('month')}>
              Mês
            </Button>
            <Button variant="outline" size="sm" onClick={() => onViewChange?.('day')}>
              Dia
            </Button>
          </div>
        </div>

        {/* Week grid */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="w-24 px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">Hora</th>
                {days.map((day) => (
                  <th key={day.toISOString()} className={`px-2 py-2 text-center text-xs font-medium text-gray-500 uppercase ${isToday(day) ? 'bg-primary-50' : ''}`}>
                    <div>{dayNames[day.getDay()]}</div>
                    <div className={`font-semibold ${isToday(day) ? 'text-primary-600' : 'text-gray-900'}`}>
                      {format(day, 'd')}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Time slots - 30 min intervals from 8h to 19h */}
              {Array.from({ length: 22 }, (_, i) => i + 8).map((hour) => (
                <tr key={hour} className="border-b border-gray-100">
                  <td className="w-24 px-2 py-1 text-xs text-gray-500 text-right pr-2">
                    {hour.toString().padStart(2, '0')}:00
                  </td>
                  {days.map((day) => {
                    const dayAppointments = appointments.filter((apt) => {
                      const aptDate = new Date(apt.scheduled_at);
                      return isSameDay(aptDate, day) && aptDate.getHours() === hour;
                    });

                    return (
                      <td key={day.toISOString()} className={`p-1 ${isToday(day) ? 'bg-primary-50' : ''} min-h-[60px] relative`}>
                        {dayAppointments.map((apt) => (
                          <div
                            key={apt.id}
                            className="absolute inset-x-1 top-1 bottom-1 rounded-lg text-xs p-1 cursor-pointer overflow-hidden"
                            style={{
                              backgroundColor: apt.service_color,
                              color: 'white',
                              zIndex: 10,
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onAppointmentClick?.(apt);
                            }}
                          >
                            <div className="font-medium truncate">{apt.client_name}</div>
                            <div className="opacity-90 truncate">{apt.service_name}</div>
                          </div>
                        ))}
                        {!dayAppointments.length && !readOnly && (
                          <div
                            className="absolute inset-0 flex items-center justify-center"
                            onClick={(e) => {
                              e.stopPropagation();
                              const dateTime = new Date(day);
                              dateTime.setHours(hour, 0, 0, 0);
                              onCreateAppointment?.(dateTime);
                            }}
                          >
                            <div className="w-full h-full flex items-center justify-center border-2 border-dashed border-gray-200 rounded-lg text-gray-300 text-xs">
                              +
                            </div>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ============================================
  // DAY VIEW
  // ============================================
  const renderDayView = () => {
    const dayAppointments = appointments.filter((apt) =>
      isSameDay(new Date(apt.scheduled_at), currentDate)
    ).sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1, 'day')}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                {format(currentDate, 'EEEE, dd/MM/yyyy', { locale: ptBR })}
              </h2>
              <p className="text-sm text-gray-500">
                {dayAppointments.length} agendamento{dayAppointments.length !== 1 ? 's' : ''}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate(1, 'day')}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToToday}>
              <Today className="w-4 h-4 mr-1" /> Hoje
            </Button>
            <Button variant="outline" size="sm" onClick={() => onViewChange?.('week')}>
              Semana
            </Button>
            <Button variant="outline" size="sm" onClick={() => onViewChange?.('month')}>
              Mês
            </Button>
          </div>
        </div>

        {/* Appointments list */}
        <div className="p-4">
          {dayAppointments.length === 0 ? (
            <div className="text-center py-12">
              <CalendarIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Nenhum agendamento neste dia</p>
              {!readOnly && (
                <Button className="mt-4" onClick={() => onCreateAppointment?.(currentDate)}>
                  <CalendarIcon className="w-4 h-4 mr-2" />
                  Novo agendamento
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {dayAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="flex items-center gap-4 p-4 bg-white rounded-lg border border-gray-200 hover:border-primary-200 transition-colors"
                >
                  <div className={`w-1 h-12 rounded-l-lg ${getStatusColor(apt.status)}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-semibold text-gray-900">{apt.client_name}</span>
                      <Badge variant={apt.status === 'confirmed' ? 'success' : apt.status === 'pending' ? 'warning' : 'gray'} size="sm">
                        {apt.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-500 flex items-center gap-2 mt-1">
                      <Clock className="w-4 h-4" />
                      {format(new Date(apt.scheduled_at), 'HH:mm')} - {apt.service_name}
                      <span className="text-gray-300">•</span>
                      <User className="w-4 h-4" />
                      {apt.professional_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => onAppointmentClick?.(apt)}>
                      <MoreVertical className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Render based on current view
  switch (currentView) {
    case 'week':
      return renderWeekView();
    case 'day':
      return renderDayView();
    default:
      return renderMonthView();
  }
}

// ============================================
// HELPERS
// ============================================

const ptBR = require('date-fns/locale/ptBR');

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