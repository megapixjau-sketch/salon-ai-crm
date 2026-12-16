import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formatPriceCents } from '@salon-crm/shared/validators/service';
import { Plus, Search, Filter, Scissors, Trash2, Edit, Eye, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';

export function ServicosPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');
  const [page, setPage] = useState(1);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    duration_min: 60,
    price_cents: 0,
    category: 'manicure' as 'manicure' | 'pedicure' | 'alongamento' | 'design' | 'outro',
    professional_ids: [] as string[],
    color: '',
  });

  // Fetch data
  const { data: servicesData, isLoading: servicesLoading } = useQuery({
    queryKey: ['services', page, searchTerm, categoryFilter, activeFilter],
    queryFn: () => api.getServices({ page, limit: 20, search: searchTerm, category: categoryFilter, active: activeFilter === 'all' ? undefined : activeFilter === 'true' }),
  });

  const { data: professionals } = useQuery({
    queryKey: ['professionals'],
    queryFn: () => api.getProfessionals(),
  });

  // Mutations
  const queryClient = useQueryClient();

  const createServiceMutation = useMutation({
    mutationFn: (data: any) => api.createService(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast.success('Serviço criado!');
      setIsCreateModalOpen(false);
      resetForm();
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao criar serviço'),
  });

  const updateServiceMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateService(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast.success('Serviço atualizado!');
      setIsModalOpen(false);
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar'),
  });

  const deleteServiceMutation = useMutation({
    mutationFn: (id: string) => api.deleteService(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast.success('Serviço inativado!');
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao inativar'),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (selectedService) {
        await updateServiceMutation.mutateAsync({ id: selectedService.id, data: formData });
      } else {
        await createServiceMutation.mutateAsync(formData);
      }
      setIsModalOpen(false);
      setIsCreateModalOpen(false);
      resetForm();
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza? Serviços com agendamentos futuros serão apenas inativados.')) {
      deleteServiceMutation.mutate(id);
    }
  };

  const openEditModal = (service: any) => {
    setSelectedService(service);
    setFormData({
      name: service.name,
      description: service.description || '',
      duration_min: service.duration_min,
      price_cents: service.price_cents,
      category: service.category,
      professional_ids: service.professional_ids ? JSON.parse(service.professional_ids) : [],
      color: service.color || '',
    });
    setIsModalOpen(true);
  };

  const openCreateModal = () => {
    setSelectedService(null);
    resetForm();
    setIsCreateModalOpen(true);
  };

  const closeModal = () => {
    setSelectedService(null);
    setIsModalOpen(false);
    setIsCreateModalOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      duration_min: 60,
      price_cents: 0,
      category: 'manicure',
      professional_ids: [],
      color: getDefaultColorForCategory('manicure'),
    });
  };

  const handleProfessionalChange = (professionalId: string) => {
    const newIds = formData.professional_ids.includes(professionalId)
      ? formData.professional_ids.filter((id: string) => id !== professionalId)
      : [...formData.professional_ids, professionalId];
    setFormData({ ...formData, professional_ids: newIds });
  };

  const services = servicesData?.data || [];
  const pagination = servicesData?.pagination;

  const categoryLabels: Record<string, string> = {
    manicure: 'Manicure',
    pedicure: 'Pedicure',
    alongamento: 'Alongamento',
    design: 'Design',
    outro: 'Outro',
  };

  const categoryColors: Record<string, string> = {
    manicure: 'primary',
    pedicure: 'pink',
    alongamento: 'amber',
    design: 'green',
    outro: 'gray',
  };

  if (servicesLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold">Serviços</h1></div>
          <Button disabled>Novo serviço</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4].map(i => <Card key={i} className="h-40" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Serviços</h1>
          <p className="text-gray-600">Catálogo de serviços do salão</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="w-4 h-4 mr-2" /> Novo Serviço
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input placeholder="Buscar serviço..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-64 pl-10" />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <Select.Option value="all">Todas</Select.Option>
              <Select.Option value="manicure">Manicure</Select.Option>
              <Select.Option value="pedicure">Pedicure</Select.Option>
              <Select.Option value="alongamento">Alongamento</Select.Option>
              <Select.Option value="design">Design</Select.Option>
              <Select.Option value="outro">Outro</Select.Option>
            </Select>
            <Select value={activeFilter} onValueChange={setActiveFilter}>
              <Select.Option value="all">Todos</Select.Option>
              <Select.Option value="true">Ativos</Select.Option>
              <Select.Option value="false">Inativos</Select.Option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Services Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <Scissors className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">Nenhum serviço cadastrado</p>
            <Button className="mt-4" onClick={openCreateModal}>Cadastrar primeiro serviço</Button>
          </div>
        ) : (
          services.map((service: any) => (
            <ServiceCard
              key={service.id}
              service={service}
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
        title="Editar Serviço"
        size="lg"
      >
        <ServiceForm onSubmit={handleSubmit} formData={formData} setFormData={setFormData} professionals={professionals?.data || []} isLoading={false} />
      </Modal>

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => { setIsCreateModalOpen(false); resetForm(); }}
        title="Novo Serviço"
        size="lg"
      >
        <ServiceForm onSubmit={handleSubmit} formData={formData} setFormData={setFormData} professionals={professionals?.data || []} isLoading={false} />
      </Modal>
    </div>
  );
}

function ServiceCard({ service, onEdit, onDelete }: any) {
  const categoryColor = categoryColors[service.category] || 'gray';
  const categoryLabel = categoryLabels[service.category] || service.category;

  return (
    <Card className="p-4 hover:border-primary-200 transition-colors h-full flex flex-col">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <div className={`w-3 h-3 rounded-full ${getCategoryColor(categoryColor)}`} />
            <h3 className="font-semibold text-gray-900">{service.name}</h3>
            <Badge variant={categoryColor as any} size="sm">{categoryLabel}</Badge>
          </div>
          <p className="text-sm text-gray-500 line-clamp-2">{service.description || 'Sem descrição'}</p>
        </div>
        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold" style={{ backgroundColor: service.color }}>
          {service.name.charAt(0).toUpperCase()}
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm text-gray-600 mb-4">
        <span className="flex items-center gap-1">
          <Scissors className="w-4 h-4" />
          {service.duration_min} min
        </span>
        <span className="flex items-center gap-1 font-medium">
          {formatPriceCents(service.price_cents)}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
        {service.professional_ids && JSON.parse(service.professional_ids).length > 0 ? (
          <>Profissionais: {JSON.parse(service.professional_ids).length}</>
        ) : (
          <>Todos os profissionais</>
        )}
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
        <Button variant="ghost" size="sm" onClick={() => onEdit(service)}>Editar</Button>
        <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700" onClick={() => handleDelete(service.id)}>
          {service.active ? 'Inativar' : 'Excluir'}
        </Button>
      </div>
    </Card>
  );
}

function ServiceForm({ onSubmit, formData, setFormData, professionals, isLoading }: any) {
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <Input label="Nome *" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
        <Select
          label="Categoria *"
          value={formData.category}
          onValueChange={v => setFormData({...formData, category: v as any})}
          options={[
            {value: 'manicure', label: 'Manicure'},
            {value: 'pedicure', label: 'Pedicure'},
            {value: 'alongamento', label: 'Alongamento'},
            {value: 'design', label: 'Design'},
            {value: 'outro', label: 'Outro'},
          ]}
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Duração (min) *"
          type="number"
          min="15"
          max="480"
          step="15"
          value={formData.duration_min}
          onChange={e => setFormData({...formData, duration_min: parseInt(e.target.value)})}
          required
        />
        <Input
          label="Preço (R$) *"
          type="number"
          step="0.01"
          min="0.01"
          value={formData.price_cents / 100}
          onChange={e => setFormData({...formData, price_cents: Math.round(parseFloat(e.target.value) * 100)})}
          required
        />
      </div>

      <Input
        label="Cor do Card (Hex)"
        value={formData.color}
        onChange={e => setFormData({...formData, color: e.target.value})}
        placeholder="#8B5CF6"
      />

      <Textarea label="Descrição" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Descrição do serviço" rows={3} />

      <div>
        <label className="label">Profissionais que realizam</label>
        <div className="flex flex-wrap gap-2 mt-2">
          {professionals.map((p: any) => (
            <label key={p.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer hover:bg-gray-50">
              <input
                type="checkbox"
                checked={formData.professional_ids.includes(p.id)}
                onChange={e => {
                  const newIds = formData.professional_ids.includes(p.id)
                    ? formData.professional_ids.filter((id: string) => id !== p.id)
                    : [...formData.professional_ids, p.id];
                  setFormData({...formData, professional_ids: newIds});
                }}
                className="w-4 h-4 text-primary-600 rounded"
              />
              <span className="text-sm text-gray-700">{p.name}</span>
            </label>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-1">Deixe vazio para permitir todos os profissionais</p>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
        <Button type="button" variant="ghost" onClick={() => {}}>Cancelar</Button>
        <Button type="submit" loading={isLoading}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

function handleDelete(id: string) {
  if (confirm('Tem certeza? Serviços com agendamentos futuros serão apenas inativados.')) {
    deleteServiceMutation.mutate(id);
  }
}

function closeModal() {
  setSelectedService(null);
  setIsModalOpen(false);
  setIsCreateModalOpen(false);
  resetForm();
}

// Imports and helpers
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formatPriceCents } from '@salon-crm/shared/validators/service';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Scissors, Search, Trash2, Edit, Eye, Loader2 } from 'lucide-react';
import { formatPriceCents } from '@salon-crm/shared/validators/service';

const [searchTerm, setSearchTerm] = useState('');
const [categoryFilter, setCategoryFilter] = useState<string>('all');
const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');
const [page, setPage] = useState(1);
const [selectedService, setSelectedService] = useState<any>(null);
const [isModalOpen, setIsModalOpen] = useState(false);
const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
const [formData, setFormData] = useState({...});

const { data: professionals } = useQuery({ queryKey: ['professionals'], queryFn: () => api.getProfessionals() });

const deleteServiceMutation = useMutation({...});
const createServiceMutation = useMutation({...});
const updateServiceMutation = useMutation({...});

const categoryLabels = { manicure: 'Manicure', pedicure: 'Pedicure', alongamento: 'Alongamento', design: 'Design', outro: 'Outro' };
const categoryColors = { manicure: 'primary', pedicure: 'pink', alongamento: 'amber', design: 'green', outro: 'gray' };

function getCategoryColor(category: string): string {
  const colors = { primary: 'bg-primary-500', pink: 'bg-pink-500', amber: 'bg-amber-500', green: 'bg-green-500', gray: 'bg-gray-500' };
  return colors[categoryColors[category] as keyof typeof colors] || 'bg-gray-500';
}

function handleDelete(id: string) {
  if (confirm('Tem certeza? Serviços com agendamentos futuros serão apenas inativados.')) {
    deleteServiceMutation.mutate(id);
  }
}

function closeModal() {
  setSelectedService(null);
  setIsModalOpen(false);
  setIsCreateModalOpen(false);
  resetForm();
}

function resetForm() {
  setFormData({
    name: '',
    description: '',
    duration_min: 60,
    price_cents: 0,
    category: 'manicure',
    professional_ids: [],
    color: getDefaultColorForCategory('manicure'),
  });
}

function getDefaultColorForCategory(category: string): string {
  const colors = { manicure: '#8B5CF6', pedicure: '#EC4899', alongamento: '#F59E0B', design: '#10B981', outro: '#6B7280' };
  return colors[category as keyof typeof colors] || colors.manicure;
}