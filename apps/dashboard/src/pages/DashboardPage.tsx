import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Users,
  CalendarCheck,
  DollarSign,
  Star,
  AlertCircle,
  Cake,
  Clock,
  TrendingUp,
  ExternalLink,
} from 'lucide-react';
import { api } from '../services/api';
import { toast } from 'sonner';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { AppointmentCard } from '../components/appointments/AppointmentCard';

export function DashboardPage() {
  const [selectedPeriod, setSelectedPeriod] = useState('today');

  // Fetch dashboard stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboardStats', selectedPeriod],
    queryFn: () => api.getDashboardStats(),
  });

  // Fetch upcoming appointments
  const { data: upcoming, isLoading: upcomingLoading } = useQuery({
    queryKey: ['upcomingAppointments'],
    queryFn: () => api.getUpcomingAppointments(5),
  });

  // Fetch alerts
  const { data: alerts, isLoading: alertsLoading } = useQuery({
    queryKey: ['dashboardAlerts'],
    queryFn: () => api.getAlerts(),
  });

  const statCards = [
    {
      name: 'Agendamentos Hoje',
      value: stats?.data?.appointments_today || 0,
      icon: CalendarCheck,
      color: 'bg-blue-500',
      trend: '+12%',
      trendColor: 'text-green-600',
    },
    {
      name: 'Confirmados',
      value: stats?.data?.confirmed_today || 0,
      icon: CalendarCheck,
      color: 'bg-green-500',
      trend: '+8%',
      trendColor: 'text-green-600',
    },
    {
      name: 'Faturamento',
      value: `R$ ${((stats?.data?.revenue_today_cents || 0) / 100).toFixed(2)}`,
      icon: DollarSign,
      color: 'bg-purple-500',
      trend: '+15%',
      trendColor: 'text-green-600',
    },
    {
      name: 'Clientes Ativos',
      value: stats?.data?.clients_total || 0,
      icon: Users,
      color: 'bg-pink-500',
      trend: '+3%',
      trendColor: 'text-green-600',
    },
  ];

  const alertIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    warning: AlertCircle,
    info: Cake,
    success: TrendingUp,
  };

  if (statsLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="h-24" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="h-80" />
          <Card className="lg:col-span-2 h-80" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Visão geral do seu salão</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="input w-auto"
          >
            <option value="today">Hoje</option>
            <option value="week">Esta semana</option>
            <option value="month">Este mês</option>
          </select>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <Card key={stat.name}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
                  <p className={`text-sm font-medium mt-1 ${stat.trendColor} flex items-center gap-1`}>
                    <TrendingUp className="w-4 h-4" />
                    {stat.trend} vs período anterior
                  </p>
                </div>
                <div className={`p-3 rounded-xl ${stat.color}`}>
                  <stat.icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Alerts & Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              Alertas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alertsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-gray-100 rounded animate-pulse" />
                ))}
              </div>
            ) : alerts?.data?.length === 0 ? (
              <p className="text-gray-500 text-center py-4">Nenhum alerta no momento ✨</p>
            ) : (
              <div className="space-y-3">
                {alerts?.data?.map((alert: any) => (
                  <div
                    key={alert.message}
                    className={`flex items-start gap-3 p-3 rounded-lg ${
                      alert.type === 'warning' ? 'bg-orange-50 border border-orange-200' :
                      alert.type === 'success' ? 'bg-green-50 border border-green-200' :
                      'bg-blue-50 border border-blue-200'
                    }`}
                  >
                    <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
                      alert.type === 'warning' ? 'bg-orange-100 text-orange-600' :
                      alert.type === 'success' ? 'bg-green-100 text-green-600' :
                      'bg-blue-100 text-blue-600'
                    }`}>
                      {alert.type === 'warning' ? <AlertCircle className="w-4 h-4" /> :
                        alert.type === 'success' ? <TrendingUp className="w-4 h-4" /> :
                        <Cake className="w-4 h-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-900">{alert.message}</p>
                      {alert.action_url && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="mt-1 p-0 h-auto"
                          onClick={() => window.location.href = alert.action_url}
                        >
                          {alert.action_label}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Appointments */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Próximos Agendamentos</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <a href="/agenda">Ver todos <ExternalLink className="w-4 h-4 ml-1" /></a>
            </Button>
          </CardHeader>
          <CardContent>
            {upcomingLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-gray-100 rounded animate-pulse" />
                ))}
              </div>
            ) : upcoming?.data?.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">Nenhum agendamento futuro</p>
                <Button className="mt-4" asChild>
                  <a href="/agenda">Novo agendamento</a>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {upcoming?.data?.map((apt: any) => (
                  <AppointmentCard key={apt.id} appointment={apt} compact />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatItem
          icon={Cake}
          label="Aniversariantes hoje"
          value={alerts?.data?.find((a: any) => a.message.includes('aniversário'))?.message.match(/\d+/)?.[0] || '0'}
          color="text-pink-600"
        />
        <StatItem
          icon={Clock}
          label="Pendentes confirmação"
          value={alerts?.data?.find((a: any) => a.message.includes('confirmação'))?.message.match(/\d+/)?.[0] || '0'}
          color="text-orange-600"
        />
        <StatItem
          icon={Users}
          label="Inativos &gt; 45 dias"
          value={alerts?.data?.find((a: any) => a.message.includes('inativ'))?.message.match(/\d+/)?.[0] || '0'}
          color="text-blue-600"
        />
        <StatItem
          icon={TrendingUp}
          label="Comissões pendentes"
          value={alerts?.data?.find((a: any) => a.message.includes('comiss'))?.message.match(/R\$ ([\d.,]+)/)?.[1] || '0'}
          color="text-green-600"
        />
      </div>
    </div>
  );
}

function StatItem({ icon: Icon, label, value, color }: any) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg bg-gray-100 ${color}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-sm text-gray-500">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}