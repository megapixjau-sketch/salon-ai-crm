import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Plus, Search, Filter, DollarSign, CreditCard, Wallet, TrendingUp, Download, Calendar, Filter as FilterIcon } from 'lucide-react';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { formatPriceCents } from '@salon-crm/shared/validators/service';

export function FinanceiroPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'revenue' | 'expense' | 'commission_payout'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState(() => format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [page, setPage] = useState(1);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    appointment_id: '',
    client_id: '',
    professional_id: '',
    type: 'revenue' as 'revenue' | 'expense' | 'commission_payout',
    amount_cents: 0,
    description: '',
    category: 'service' as 'service' | 'product' | 'rent' | 'supplies' | 'commission',
    payment_method: 'pix' as 'pix' | 'cash' | 'card' | 'transfer',
    occurred_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
  });

  // Fetch data
  const { data: transactionsData, isLoading: transactionsLoading } = useQuery({
    queryKey: ['transactions', page, searchTerm, typeFilter, categoryFilter, paymentMethodFilter, startDate, endDate],
    queryFn: () => api.getTransactions({ page, limit: 20, search: searchTerm, type: typeFilter, category: categoryFilter, payment_method: paymentMethodFilter, start_date: startDate, end_date: endDate }),
  });

  const { data: summaryData } = useQuery({
    queryKey: ['financeSummary', startDate, endDate],
    queryFn: () => api.getFinanceSummary({ start_date: startDate, end_date: endDate }),
  });

  const { data: commissionsData } = useQuery({
    queryKey: ['commissions', startDate, endDate],
    queryFn: () => api.getCommissions({ start_date: startDate, end_date: endDate }),
  });

  const { data: clientsData } = useQuery({
    queryKey: ['clients', 'all'],
    queryFn: () => api.getClients({ limit: 500 }),
  });

  const { data: professionalsData } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => api.getProfessionals(),
  });

  // Mutations
  const queryClient = useQueryClient();

  const createTransactionMutation = useMutation({
    mutationFn: (data: any) => api.createTransaction(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['financeSummary'] });
      queryClient.invalidateQueries({ queryKey: ['commissions'] });
      toast.success('Lançamento criado!');
      setIsCreateModalOpen(false);
      setFormData({ appointment_id: '', client_id: '', professional_id: '', type: 'revenue', amount_cents: 0, description: '', category: 'service', payment_method: 'pix', occurred_at: format(new Date(), "yyyy-MM-dd'T'HH:mm") });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao criar lançamento'),
  });

  const deleteTransactionMutation = useMutation({
    mutationFn: (id: string) => api.deleteTransaction(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['financeSummary'] });
      toast.success('Lançamento excluído!');
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao excluir'),
  });

  const markCommissionPaidMutation = useMutation({
    mutationFn: (id: string) => api.markCommissionPaid(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commissions'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Comissão marcada como paga!');
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao marcar comissão'),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createTransaction(formData);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['financeSummary'] });
      queryClient.invalidateQueries({ queryKey: ['commissions'] });
      toast.success('Lançamento criado!');
      setIsCreateModalOpen(false);
      setFormData({ appointment_id: '', client_id: '', professional_id: '', type: 'revenue', amount_cents: 0, description: '', category: 'service', payment_method: 'pix', occurred_at: format(new Date(), "yyyy-MM-dd'T'HH:mm") });
    } catch (error: any) {
      toast.error(error.message || 'Erro ao criar lançamento');
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Excluir este lançamento?')) {
      deleteTransactionMutation.mutate(id);
    }
  };

  const transactions = transactionsData?.data || [];
  const pagination = transactionsData?.pagination;
  const summary = summaryData?.data;
  const commissions = commissionsData?.data || [];

  const typeLabels: Record<string, string> = { revenue: 'Receita', expense: 'Despesa', commission_payout: 'Comissão' };
  const typeColors: Record<string, string> = { revenue: 'success', expense: 'danger', commission_payout: 'warning' };

  if (transactionsLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold">Financeiro</h1></div>
          <Button disabled>Novo lançamento</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Card key={i} className="h-24" />)}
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
          <h1 className="text-2xl font-bold text-gray-900">Financeiro</h1>
          <p className="text-gray-600">Controle financeiro do salão</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Novo Lançamento
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Receita Total</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{formatPriceCents(summary?.revenue_cents || 0)}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-xl">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Despesas</p>
                <p className="text-3xl font-bold text-red-600 mt-1">{formatPriceCents(summary?.expenses_cents || 0)}</p>
              </div>
              <div className="p-3 bg-red-100 rounded-xl">
                <Wallet className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Lucro</p>
                <p className="text-3xl font-bold text-primary-600 mt-1">{formatPriceCents(summary?.profit_cents || 0)}</p>
              </div>
              <div className="p-3 bg-primary-100 rounded-xl">
                <TrendingUp className="w-6 h-6 text-primary-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Comissões Pendentes</p>
                <p className="text-3xl font-bold text-orange-600 mt-1">{formatPriceCents(summary?.commissions_pending_cents || 0)}</p>
              </div>
              <div className="p-3 bg-orange-100 rounded-xl">
                <CreditCard className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input placeholder="Buscar descrição..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-64 pl-10" />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <Select.Option value="all">Todos</Select.Option>
              <Select.Option value="revenue">Receita</Select.Option>
              <Select.Option value="expense">Despesa</Select.Option>
              <Select.Option value="commission_payout">Comissão</Select.Option>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <Select.Option value="all">Todas categorias</Select.Option>
              <Select.Option value="service">Serviço</Select.Option>
              <Select.Option value="product">Produto</Select.Option>
              <Select.Option value="rent">Aluguel</Select.Option>
              <Select.Option value="supplies">Materiais</Select.Option>
              <Select.Option value="commission">Comissão</Select.Option>
            </Select>
            <Select value={paymentMethodFilter} onValueChange={setPaymentMethodFilter}>
              <Select.Option value="all">Todas formas pgto</Select.Option>
              <Select.Option value="pix">PIX</Select.Option>
              <Select.Option value="cash">Dinheiro</Select.Option>
              <Select.Option value="card">Cartão</Select.Option>
              <Select.Option value="transfer">Transferência</Select.Option>
            </Select>
            <div className="flex items-center gap-2">
              <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-40" />
              <span className="text-gray-400">a</span>
              <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-40" />
            </div>
          </div>
        </div>
      </Card>

      {/* Transactions List */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Lançamentos</CardTitle>
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> Novo Lançamento
          </Button>
        </CardHeader>
        <CardContent>
          {transactionsLoading ? (
            <div className="space-y-3">
              {[1,2,3,4,5].map(i => <div key={i} className="h-12 bg-gray-100 rounded animate-pulse" />)}
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-8">
              <DollarSign className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Nenhum lançamento encontrado</p>
              <Button className="mt-4" onClick={() => setIsCreateModalOpen(true)}>Primeiro lançamento</Button>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx: any) => (
                <TransactionRow key={tx.id} transaction={tx} onDelete={handleDelete} />
              ))}
            </div>
          )}
          {pagination && pagination.total_pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Anterior</Button>
              <span className="text-sm text-gray-600">Página {page} de {pagination.total_pages}</span>
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(pagination.total_pages, p + 1))} disabled={page === pagination.total_pages}>Próxima</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Commissions Section */}
      {commissions.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Comissões do Período</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {commissions.map((comm: any) => (
                <div key={comm.professional_id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{comm.professional_name}</p>
                    <p className="text-sm text-gray-500">{comm.commission_pct}% • Receita: {formatPriceCents(comm.revenue_cents)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-orange-600">Pendente: {formatPriceCents(comm.pending_cents)}</p>
                    <p className="text-sm text-gray-500">Pago: {formatPriceCents(comm.paid_cents)}</p>
                    {comm.pending_cents > 0 && (
                      <Button size="sm" className="mt-2" variant="secondary" onClick={() => markCommissionPaidMutation.mutate(comm.professional_id)}>
                        Marcar como pago
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => { setIsCreateModalOpen(false); resetForm(); }}
        title="Novo Lançamento"
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Tipo *"
              value={formData.type}
              onValueChange={v => setFormData({...formData, type: v as any})}
              options={[
                {value: 'revenue', label: 'Receita'},
                {value: 'expense', label: 'Despesa'},
                {value: 'commission_payout', label: 'Pagamento de Comissão'},
              ]}
              required
            />
            <Select
              label="Categoria *"
              value={formData.category}
              onValueChange={v => setFormData({...formData, category: v as any})}
              options={[
                {value: 'service', label: 'Serviço'},
                {value: 'product', label: 'Produto'},
                {value: 'rent', label: 'Aluguel'},
                {value: 'supplies', label: 'Materiais'},
                {value: 'commission', label: 'Comissão'},
              ]}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Valor (R$) *"
              type="number"
              step="0.01"
              min="0.01"
              value={formData.amount_cents / 100}
              onChange={e => setFormData({...formData, amount_cents: Math.round(parseFloat(e.target.value) * 100)})}
              required
            />
            <Select
              label="Forma de Pagamento *"
              value={formData.payment_method}
              onValueChange={v => setFormData({...formData, payment_method: v as any})}
              options={[
                {value: 'pix', label: 'PIX'},
                {value: 'cash', label: 'Dinheiro'},
                {value: 'card', label: 'Cartão'},
                {value: 'transfer', label: 'Transferência'},
              ]}
              required
            />
          </div>
          <Input
            label="Descrição *"
            value={formData.description}
            onChange={e => setFormData({...formData, description: e.target.value})}
            placeholder="Ex: Corte feminino, Aluguel salão, Comissão Maria..."
            required
          />
          <Input
            label="Data/Hora *"
            type="datetime-local"
            value={formData.occurred_at}
            onChange={e => setFormData({...formData, occurred_at: e.target.value})}
            required
          />
          <div className="grid grid-cols-3 gap-4">
            <Select
              label="Cliente"
              value={formData.client_id}
              onValueChange={v => setFormData({...formData, client_id: v})}
              options={[{value: '', label: 'Nenhum'}, ...(clientsData?.data?.map((c: any) => ({value: c.id, label: c.name})) || [])]}
              placeholder="Opcional"
            />
            <Select
              label="Profissional"
              value={formData.professional_id}
              onValueChange={v => setFormData({...formData, professional_id: v})}
              options={[{value: '', label: 'Nenhum'}, ...(professionalsData?.data?.map((p: any) => ({value: p.id, label: p.name})) || [])]}
              placeholder="Opcional"
            />
            <Select
              label="Agendamento"
              value={formData.appointment_id}
              onValueChange={v => setFormData({...formData, appointment_id: v})}
              options={[{value: '', label: 'Nenhum'}]}
              placeholder="Opcional"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <Button type="button" variant="ghost" onClick={() => setIsCreateModalOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary">Criar Lançamento</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function TransactionRow({ transaction, onDelete }: any) {
  const typeColor = typeColors[transaction.type] || 'gray';
  return (
    <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200 hover:border-primary-200 transition-colors">
      <div className="flex items-center gap-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${typeColors[transaction.type] === 'success' ? 'bg-green-100' : typeColors[transaction.type] === 'danger' ? 'bg-red-100' : 'bg-yellow-100'}`}>
          <DollarSign className={`w-5 h-5 ${typeColors[transaction.type] === 'success' ? 'text-green-600' : typeColors[transaction.type] === 'danger' ? 'text-red-600' : 'text-yellow-600'}`} />
        </div>
        <div>
          <p className="font-medium text-gray-900">{transaction.description}</p>
          <p className="text-sm text-gray-500 flex items-center gap-2">
            <span>{format(new Date(transaction.occurred_at), 'dd/MM/yyyy HH:mm', { locale: require('date-fns/locale/ptBR') })}</span>
            <span className="text-gray-300">•</span>
            <span className="capitalize">{transaction.category}</span>
            {transaction.payment_method && <span className="text-gray-300">•</span>}
            {transaction.payment_method && <span className="uppercase">{transaction.payment_method}</span>}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <span className={`font-bold text-lg ${typeColors[transaction.type] === 'success' ? 'text-green-600' : typeColors[transaction.type] === 'danger' ? 'text-red-600' : 'text-yellow-600'}`}>
          {transaction.type === 'expense' ? '-' : '+'} {formatPriceCents(transaction.amount_cents)}
        </span>
        <Badge variant="gray" size="sm">{transaction.payment_method?.toUpperCase() || '-'}</Badge>
        <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700" onClick={() => onDelete(transaction.id)}>Excluir</Button>
      </div>
    </div>
  );
}

// Helper functions
import { Search, DollarSign, Wallet, TrendingUp, CreditCard, Download, Calendar, Filter } from 'lucide-react';
import { formatPriceCents } from '@salon-crm/shared/validators/service';
import { api } from '../../services/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../components/ui/Modal';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const [searchTerm, setSearchTerm] = useState('');
const [typeFilter, setTypeFilter] = useState<'all' | 'revenue' | 'expense' | 'commission_payout'>('all');
const [categoryFilter, setCategoryFilter] = useState<string>('all');
const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('all');
const [page, setPage] = useState(1);
const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
const [formData, setFormData] = useState({...});

const handleSubmit = async (e: React.FormEvent) => { e.preventDefault(); ... };
const handleDelete = (id: string) => { if (confirm(...)) deleteTransactionMutation.mutate(id); };
const resetForm = () => setFormData({...});

const typeLabels = { revenue: 'Receita', expense: 'Despesa', commission_payout: 'Comissão' };
const typeColors: Record<string, string> = { revenue: 'success', expense: 'danger', commission_payout: 'warning' };

const clientsData = useQuery({ queryKey: ['clients', 'all'], queryFn: () => api.getClients({ limit: 500 }) });
const professionalsData = useQuery({ queryKey: ['professionals'], queryFn: () => api.getProfessionals() });