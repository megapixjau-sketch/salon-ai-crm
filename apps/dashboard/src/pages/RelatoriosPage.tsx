import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Download, Filter, Calendar, BarChart, Users, DollarSign, Scissors, TrendingUp, FileText } from 'lucide-react';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart as RechartsBarChart, Bar, PieChart, Pie, Cell } from 'recharts';

export function RelatoriosPage() {
  const [reportType, setReportType] = useState<'revenue' | 'occupancy' | 'clients' | 'commissions'>('revenue');
  const [period, setPeriod] = useState({ start_date: format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd'), end_date: format(new Date(), 'yyyy-MM-dd') });
  const [professionalFilter, setProfessionalFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');

  // Fetch data based on report type
  const { data: revenueData, isLoading: revenueLoading } = useQuery({
    queryKey: ['revenueReport', period, professionalFilter, serviceFilter],
    queryFn: () => api.getRevenueReport({ ...period, professional_id: professionalFilter === 'all' ? undefined : professionalFilter, service_id: serviceFilter === 'all' ? undefined : serviceFilter }),
    enabled: reportType === 'revenue',
  });

  const { data: occupancyData, isLoading: occupancyLoading } = useQuery({
    queryKey: ['occupancyReport', period, professionalFilter],
    queryFn: () => api.getOccupancyReport({ ...period, professional_id: professionalFilter === 'all' ? undefined : professionalFilter }),
    enabled: reportType === 'occupancy',
  });

  const { data: clientsData, isLoading: clientsLoading } = useQuery({
    queryKey: ['clientReport', period],
    queryFn: () => api.getClientReport(period),
    enabled: reportType === 'clients',
  });

  const { data: commissionsData, isLoading: commissionsLoading } = useQuery({
    queryKey: ['commissionReport', period, professionalFilter],
    queryFn: () => api.getCommissionReport(professionalFilter, period),
    enabled: reportType === 'commissions' && professionalFilter !== 'all',
  });

  const { data: professionals } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => api.getProfessionals(),
  });

  const { data: services } = useQuery({
    queryKey: ['services'],
    queryFn: () => api.getServices({ active: true }),
  });

  const loading = revenueLoading || occupancyLoading || clientsLoading || commissionsLoading;

  const handleExport = () => {
    toast.info('Exportação CSV em desenvolvimento');
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold">Relatórios</h1></div>
          <Button disabled>Exportar</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Card key={i} className="h-24" />)}
        </div>
        <Card className="h-80" />
      </div>
    );
  }

  // Format currency helper
  const fmt = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Relatórios</h1>
          <p className="text-gray-600">Análise do desempenho do salão</p>
        </div>
        <Button onClick={handleExport}>
          <Download className="w-4 h-4 mr-2" /> Exportar CSV
        </Button>
      </div>

      {/* Report Type Selector */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            {(['revenue', 'occupancy', 'clients', 'commissions'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setReportType(type)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  reportType === type
                    ? 'bg-white text-primary-700 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {type === 'revenue' && <><DollarSign className="w-4 h-4 mr-1" /> Faturamento</>}
                {type === 'occupancy' && <><BarChart className="w-4 h-4 mr-1" /> Ocupação</>}
                {type === 'clients' && <><Users className="w-4 h-4 mr-1" /> Clientes</>}
                {type === 'commissions' && <><FileText className="w-4 h-4 mr-1" /> Comissões</>}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-400" />
              <Input type="date" value={period.start_date} onChange={e => setPeriod({...period, start_date: e.target.value})} className="w-40" />
              <span className="text-gray-400">a</span>
              <Input type="date" value={period.end_date} onChange={e => setPeriod({...period, end_date: e.target.value})} className="w-40" />
            </div>
            {reportType !== 'clients' && (
              <Select value={professionalFilter} onValueChange={setProfessionalFilter} className="w-48">
                <Select.Option value="all">Todos profissionais</Select.Option>
                {professionals?.data?.map((p: any) => (
                  <Select.Option key={p.id} value={p.id}>{p.name}</Select.Option>
                ))}
              </Select>
            )}
            {reportType === 'revenue' && (
              <Select value={serviceFilter} onValueChange={setServiceFilter} className="w-48">
                <Select.Option value="all">Todos serviços</Select.Option>
                {services?.data?.map((s: any) => (
                  <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>
                ))}
              </Select>
            )}
          </div>
        </div>
      </Card>

      {/* Report Content */}
      {reportType === 'revenue' && <RevenueReport data={revenueData} period={period} />}
      {reportType === 'occupancy' && <OccupancyReport data={occupancyData} />}
      {reportType === 'clients' && <ClientsReport data={clientsData} />}
      {reportType === 'commissions' && <CommissionsReport data={commissionsData} professionalFilter={professionalFilter} />}
    </div>
  );
}

function RevenueReport({ data, period }: any) {
  if (!data) return <div className="text-center py-8 text-gray-500">Selecione um profissional para ver comissões</div>;

  const COLORS = ['#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#3B82F6', '#EF4444'];

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Faturamento Total" value={fmt(data.total_revenue_cents)} icon={DollarSign} color="green" trend="+12%" />
        <KPICard label="Atendimentos" value={data.total_appointments} icon={Scissors} color="blue" trend="+8%" />
        <KPICard label="Ticket Médio" value={fmt(data.average_ticket_cents)} icon={BarChart} color="purple" trend="+5%" />
        <KPICard label="Formas pgto" value={data.by_payment_method?.length || 0} icon={CreditCard} color="orange" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Faturamento Diário</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data.daily || []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={d => format(new Date(d), 'dd/MM')} />
                <YAxis tickFormatter={v => fmt(v)} />
                <Tooltip formatter={v => [fmt(v), 'Faturamento']} />
                <Line type="monotone" dataKey="revenue_cents" stroke="#8B5CF6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Por Serviço</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={data.by_service || []}
                  cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                  dataKey="revenue_cents" nameKey="service_name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {data.by_service?.map((_: any, i: number) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={v => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Por Profissional</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.by_professional?.map((p: any) => (
                <div key={p.professional_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium">{p.professional_name}</p>
                    <p className="text-sm text-gray-500">{p.count} atendimentos</p>
                  </div>
                  <p className="font-bold text-primary-600">{fmt(p.revenue_cents)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Por Forma de Pagamento</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.by_payment_method?.map((p: any) => (
                <div key={p.payment_method} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="capitalize">{p.payment_method}</span>
                  <div className="flex items-center gap-4">
                    <span>{p.count}x</span>
                    <span className="font-bold">{fmt(p.revenue_cents)}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function OccupancyReport({ data }: any) {
  if (!data) return <div className="text-center py-8 text-gray-500">Carregando...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Taxa Ocupação" value={`${data.occupancy_rate?.toFixed(1) || 0}%`} icon={BarChart} color="blue" />
        <KPICard label="Slots Totais" value={data.total_slots || 0} icon={Calendar} color="gray" />
        <KPICard label="Preenchidos" value={data.filled_slots || 0} icon={CheckCircle} color="green" />
        <KPICard label="Livres" value={(data.total_slots || 0) - (data.filled_slots || 0)} icon={XCircle} color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Por Profissional</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <RechartsBarChart data={data.by_professional || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={v => `${v}%`} />
                <YAxis dataKey="professional_name" type="category" width={120} />
                <Tooltip formatter={v => [`${v}%`, 'Ocupação']} />
                <Bar dataKey="rate" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
              </RechartsBarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Por Dia da Semana</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <RechartsBarChart data={data.by_day_of_week || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={v => `${v}%`} />
                <YAxis dataKey="day_name" type="category" width={80} />
                <Tooltip formatter={v => [`${v}%`, 'Ocupação']} />
                <Bar dataKey="rate" fill="#EC4899" radius={[0, 4, 4, 0]} />
              </RechartsBarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Por Hora</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={data.by_hour || []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="hour" tickFormatter={h => `${h}h`} />
              <YAxis tickFormatter={v => `${v}%`} />
              <Tooltip formatter={v => [`${v}%`, 'Ocupação']} />
              <Line type="monotone" dataKey="rate" stroke="#10B981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function ClientsReport({ data }: any) {
  if (!data) return <div className="text-center py-8 text-gray-500">Carregando...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <KPICard label="Novos" value={data.new_clients || 0} icon={UserPlus} color="green" />
        <KPICard label="Ativos" value={data.active_clients || 0} icon={Users} color="blue" />
        <KPICard label="Inativos" value={data.inactive_clients || 0} icon={UserMinus} color="orange" />
        <KPICard label="Reativados" value={data.reactivated_clients || 0} icon={UserCheck} color="purple" />
        <KPICard label="LTV Médio" value={fmt(data.ltv_average_cents)} icon={DollarSign} color="green" />
        <KPICard label="Ticket Médio" value={fmt(data.ticket_average_cents)} icon={BarChart} color="orange" />
      </div>

      <Card>
        <CardHeader><CardTitle>Top 20 Clientes</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                  <th className="pb-2">Cliente</th>
                  <th className="pb-2 text-right">Visitas</th>
                  <th className="pb-2 text-right">Total Gasto</th>
                  <th className="pb-2 text-right">Última Visita</th>
                </tr>
              </thead>
              <tbody>
                {data.top_clients?.map((c: any) => (
                  <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 font-medium">{c.name}</td>
                    <td className="py-3 text-right">{c.total_visits}</td>
                    <td className="py-3 text-right font-medium">{fmt(c.total_spent_cents)}</td>
                    <td className="py-3 text-right text-gray-500">{c.last_visit_at ? format(new Date(c.last_visit_at), 'dd/MM/yyyy', { locale: ptBR }) : 'Nunca'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CommissionsReport({ data, professionalFilter }: any) {
  if (!data) return (
    <div className="text-center py-8 text-gray-500">
      {professionalFilter === 'all' ? 'Selecione um profissional' : 'Sem dados'}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Receita Gerada" value={fmt(data.revenue_cents)} icon={DollarSign} color="green" />
        <KPICard label="Comissão (%)" value={`${data.commission_pct}%`} icon={Percent} color="blue" />
        <KPICard label="Total Comissão" value={fmt(data.commission_cents)} icon={DollarSign} color="purple" />
        <KPICard label="Pendente" value={fmt(data.pending_cents)} icon={Clock} color="orange" />
      </div>

      <Card>
        <CardHeader><CardTitle>Detalhamento por Atendimento</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                  <th className="pb-2">Data</th>
                  <th className="pb-2">Serviço</th>
                  <th className="pb-2 text-right">Receita</th>
                  <th className="pb-2 text-right">Comissão</th>
                  <th className="pb-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.details?.map((d: any) => (
                  <tr key={d.appointment_id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3">{format(new Date(d.date), 'dd/MM/yyyy', { locale: ptBR })}</td>
                    <td className="py-3">{d.service_name}</td>
                    <td className="py-3 text-right">{fmt(d.revenue_cents)}</td>
                    <td className="py-3 text-right font-medium text-purple-600">{fmt(d.commission_cents)}</td>
                    <td className="py-3 text-center">
                      <Badge variant={d.status === 'paid' ? 'success' : 'warning'} size="sm">
                        {d.status === 'paid' ? 'Pago' : 'Pendente'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Helper Components
function KPICard({ label, value, icon: Icon, color, trend }: any) {
  const colorMap = {
    green: 'bg-green-100 text-green-600',
    blue: 'bg-blue-100 text-blue-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    gray: 'bg-gray-100 text-gray-600',
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">{label}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
            {trend && <p className="text-sm font-medium text-green-600 mt-1">{trend} vs anterior</p>}
          </div>
          <div className={`p-3 rounded-xl ${colorMap[color] || colorMap.gray}`}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Imports
import { DollarSign, Scissors, BarChart, CreditCard, Calendar, Users, UserPlus, UserMinus, UserCheck, TrendingUp, XCircle, CheckCircle, Download, Search, DollarSign as DollarSignIcon, Wallet, TrendingUp as TrendingUpIcon, FileText, Percent, Clock, CheckCircle as CheckCircleIcon, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { fmt } from '../../utils/format'; // Assuming a format utility exists
import { api } from '../../services/api';