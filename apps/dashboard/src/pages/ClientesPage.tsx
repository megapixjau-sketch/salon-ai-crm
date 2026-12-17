import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Plus, Search, Filter, User, Mail, Phone, Calendar, MoreVertical, Edit, Trash2, Activity, ArrowRight } from 'lucide-react';
import { api } from '../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';

export function ClientesPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'birthday' | 'inactive_45d'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'created_at' | 'last_visit_at' | 'total_spent_cents'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    birth_date: '',
    notes: '',
    allergies: '',
    preferred_professional_id: '',
  });

  // Fetch data
  const { data: clientsData, isLoading: clientsLoading } = useQuery({
    queryKey: ['clients', page, searchTerm, statusFilter, sortBy, sortOrder],
    queryFn: () => api.getClients({ page, limit: 20, search: searchTerm, status: statusFilter, sortBy, sortOrder }),
  });

  const { data: professionals } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => api.getProfessionals(),
  });

  // Mutations
  const createClientMutation = useMutation({
    mutationFn: (data: any) => api.createClient(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast.success('Cliente criado com sucesso!');
      setIsCreateModalOpen(false);
      setFormData({ name: '', phone: '', email: '', birth_date: '', notes: '', allergies: '', preferred_professional_id: '' });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao criar cliente'),
  });

  const updateClientMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateClient(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast.success('Cliente atualizado!');
      setIsModalOpen(false);
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar cliente'),
  });

  const deleteClientMutation = useMutation({
    mutationFn: (id: string) => api.deleteClient(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast.success('Cliente inativado!');
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao inativar cliente'),
  });

  const openEditModal = (client: any) => {
    setSelectedClient(client);
    setFormData({
      name: client.name,
      phone: client.phone,
      email: client.email || '',
      birth_date: client.birth_date || '',
      notes: client.notes || '',
      allergies: client.allergies || '',
      preferred_professional_id: client.preferred_professional_id || '',
    });
    setIsModalOpen(true);
  };

  const openCreateModal = () => {
    setSelectedClient(null);
    setFormData({ name: '', phone: '', email: '', birth_date: '', notes: '', allergies: '', preferred_professional_id: '' });
    setIsCreateModalOpen(true);
  };

  const closeModal = () => {
    setSelectedClient(null);
    setIsModalOpen(false);
    setIsCreateModalOpen(false);
    setFormData({ name: '', phone: '', email: '', birth_date: '', notes: '', allergies: '', preferred_professional_id: '' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (selectedClient) {
        await api.updateClient(selectedClient.id, formData);
      } else {
        await api.createClient(formData);
      }
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast.success(selectedClient ? 'Cliente atualizado!' : 'Cliente criado!');
      closeModal();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao salvar cliente');
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja inativar este cliente?')) {
      deleteClientMutation.mutate(id);
    }
  };

  if (clientsLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold">Clientes</h1></div>
          <Button disabled>Novo cliente</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map(i => <Card key={i} className="h-32" />)}
        </div>
      </div>
    );
  }

  const clients = clientsData?.data || [];
  const pagination = clientsData?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Clientes</h1>
          <p className="text-gray-600">Gerencie sua base de clientes</p>
        </div>
        <Button onClick={() => { setFormData({ name: '', phone: '', email: '', birth_date: '', notes: '', allergies: '', preferred_professional_id: '' }); setIsCreateModalOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Novo Cliente
        </Button>
      </div>

      {/* Filters & Search */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Buscar por nome, telefone ou e-mail..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-80 pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <Select.Option value="all">Todos</Select.Option>
              <Select.Option value="active">Ativos</Select.Option>
              <Select.Option value="inactive">Inativos</Select.Option>
              <Select.Option value="birthday">Aniversariantes</Select.Option>
              <Select.Option value="inactive_45d">Inativos &gt; 45 dias</Select.Option>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy} className="w-40">
              <Select.Option value="name">Nome</Select.Option>
              <Select.Option value="created_at">Cadastro</Select.Option>
              <Select.Option value="last_visit_at">Última visita</Select.Option>
              <Select.Option value="total_spent_cents">Total gasto</Select.Option>
            </Select>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </Button>
          </div>
          <div className="text-sm text-gray-500">
            {pagination?.total || 0} clientes
          </div>
        </div>
      </Card>

      {/* Clients Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {clients.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <User className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">Nenhum cliente encontrado</p>
            <Button className="mt-4" onClick={() => setIsCreateModalOpen(true)}>Cadastrar primeiro cliente</Button>
          </div>
        ) : (
          clients.map((client: any) => (
            <ClientCard
              key={client.id}
              client={client}
              onEdit={openEditModal}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      {/* Pagination */}
      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
            Anterior
          </Button>
          <span className="text-sm text-gray-600">Página {page} de {pagination.total_pages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(pagination.total_pages, p + 1))} disabled={page === pagination.total_pages}>
            Próxima
          </Button>
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title="Editar Cliente"
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nome *" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
            <Input label="Telefone *" type="tel" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="(11) 99999-9999" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="E-mail" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="email@exemplo.com" />
            <Input label="Data de Nascimento" type="date" value={formData.birth_date} onChange={e => setFormData({...formData, birth_date: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Profissional Preferido"
              value={formData.preferred_professional_id}
              onValueChange={v => setFormData({...formData, preferred_professional_id: v})}
              options={[{value: '', label: 'Nenhum'}, ...(professionals?.data?.map((p: any) => ({value: p.id, label: p.name})) || [])]}
              placeholder="Selecione"
            />
          </div>
          <Textarea label="Observações" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Observações gerais" rows={2} />
          <Textarea label="Alergias" value={formData.allergies} onChange={e => setFormData({...formData, allergies: e.target.value})} placeholder="Alergias conhecidas" rows={2} />
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <Button type="button" variant="ghost" onClick={closeModal}>Cancelar</Button>
            <Button type="submit" variant="primary">Salvar</Button>
          </div>
        </form>
      </Modal>

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => { setIsCreateModalOpen(false); setFormData({ name: '', phone: '', email: '', birth_date: '', notes: '', allergies: '', preferred_professional_id: '' }); }}
        title="Novo Cliente"
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nome *" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
            <Input label="Telefone *" type="tel" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="(11) 99999-9999" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="E-mail" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="email@exemplo.com" />
            <Input label="Data de Nascimento" type="date" value={formData.birth_date} onChange={e => setFormData({...formData, birth_date: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Profissional Preferido"
              value={formData.preferred_professional_id}
              onValueChange={v => setFormData({...formData, preferred_professional_id: v})}
              options={[{value: '', label: 'Nenhum'}, ...(professionals?.data?.map((p: any) => ({value: p.id, label: p.name})) || [])]}
              placeholder="Selecione"
            />
          </div>
          <Textarea label="Observações" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Observações gerais" rows={2} />
          <Textarea label="Alergias" value={formData.allergies} onChange={e => setFormData({...formData, allergies: e.target.value})} placeholder="Alergias conhecidas" rows={2} />
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <Button type="button" variant="ghost" onClick={() => { setIsCreateModalOpen(false); setFormData({ name: '', phone: '', email: '', birth_date: '', notes: '', allergies: '', preferred_professional_id: '' }); }}>Cancelar</Button>
            <Button type="submit" variant="primary">Criar Cliente</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ClientCard({ client, onEdit, onDelete }: any) {
  const statusBadge = client.total_visits === 0
    ? <Badge variant="gray">Novo</Badge>
    : client.last_visit_at && new Date(client.last_visit_at) < new Date(Date.now() - 45 * 24 * 60 * 60 * 1000)
      ? <Badge variant="warning">Inativo</Badge>
      : <Badge variant="success">Ativo</Badge>;

  return (
    <Card className="p-4 hover:border-primary-200 transition-colors">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
              <span className="text-primary-700 font-medium">{client.name.charAt(0).toUpperCase()}</span>
            </div>
            <div>
              <p className="font-medium text-gray-900 truncate">{client.name}</p>
              <p className="text-sm text-gray-500">{statusBadge}</p>
            </div>
          </div>
          <div className="mt-3 space-y-1 text-sm text-gray-600">
            <p className="flex items-center gap-1"><Phone className="w-4 h-4" /> {client.phone}</p>
            {client.email && <p className="flex items-center gap-1"><Mail className="w-4 h-4" /> {client.email}</p>}
            {client.birth_date && <p className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {format(new Date(client.birth_date), 'dd/MM', { locale: require('date-fns/locale/ptBR') })}</p>}
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
            <span>Visitas: <span className="font-medium text-gray-900">{client.total_visits}</span></span>
            <span className="text-gray-300 mx-1">•</span>
            <span>Total: <span className="font-medium text-gray-900">R$ {(client.total_spent_cents / 100).toFixed(2)}</span></span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => onEdit(client)}><Edit className="w-4 h-4" /></Button>
          <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700" onClick={() => onDelete(client.id)}><Trash2 className="w-4 h-4" /></Button>
        </div>
      </div>
    </Card>
  );
}