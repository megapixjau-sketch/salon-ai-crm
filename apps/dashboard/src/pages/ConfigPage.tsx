import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Save, RotateCcw, Download, Upload, Trash2, Shield, Bell, Calendar, MapPin, Phone, Mail, Key, Globe, Palette, CreditCard, Users, Bot, Settings, Loader2, Eye, EyeOff } from 'lucide-react';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';

export function ConfigPage() {
  const [activeTab, setActiveTab] = useState<'salon' | 'hours' | 'whatsapp' | 'ai' | 'reminders' | 'backup'>('salon');
  const [isSaving, setIsSaving] = useState(false);

  // Fetch current settings
  const { data: settingsData, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.getSettings(),
  });

  const queryClient = useQueryClient();

  const updateSettingsMutation = useMutation({
    mutationFn: (data: any) => api.updateSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Configurações salvas!');
      setIsSaving(false);
    },
    onError: (error: any) => {
      toast.error(error.message || 'Erro ao salvar');
      setIsSaving(false);
    },
  });

  const resetSettingsMutation = useMutation({
    mutationFn: () => api.resetSettings(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Configurações resetadas para padrão!');
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao resetar'),
  });

  // Form state
  const [salonForm, setSalonForm] = useState({
    salon_name: '',
    salon_address: '',
    salon_phone: '',
    salon_email: '',
    timezone: 'America/Sao_Paulo',
    pix_key: '',
    logo_url: '',
  });

  const [hoursForm, setHoursForm] = useState({
    monday: { open: '09:00', close: '19:00', closed: false },
    tuesday: { open: '09:00', close: '19:00', closed: false },
    wednesday: { open: '09:00', close: '19:00', closed: false },
    thursday: { open: '09:00', close: '19:00', closed: false },
    friday: { open: '09:00', close: '19:00', closed: false },
    saturday: { open: '09:00', close: '16:00', closed: false },
    sunday: { open: '09:00', close: '16:00', closed: true },
  });

  const [whatsappForm, setWhatsAppForm] = useState({
    instance_name: '',
    api_url: '',
    api_key: '',
  });

  const [aiForm, setAIForm] = useState({
    model: 'gpt-4o-mini',
    temperature: 0.3,
    max_tokens: 500,
    system_prompt: '',
  });

  const [remindersForm, setRemindersForm] = useState({
    reminder_24h_enabled: true,
    reminder_2h_enabled: true,
    reminder_manutencao_enabled: true,
    reminder_aniversario_enabled: true,
    reminder_reativacao_enabled: true,
    manutencao_alert_days: 18,
    reativacao_days: 45,
    notify_no_show_client: false,
    notify_no_show_admin: true,
  });

  // Load settings
  useEffect(() => {
    if (settingsData?.success && settingsData.data) {
      const s = settingsData.data;
      setSalonForm({
        salon_name: s.salon_name || '',
        salon_address: s.salon_address || '',
        salon_phone: s.salon_phone || '',
        salon_email: s.salon_email || '',
        timezone: s.timezone || 'America/Sao_Paulo',
        pix_key: s.pix_key || '',
        logo_url: s.logo_url || '',
      });
      setHoursForm(s.opening_hours || {
        monday: { open: '09:00', close: '19:00', closed: false },
        tuesday: { open: '09:00', close: '19:00', closed: false },
        wednesday: { open: '09:00', close: '19:00', closed: false },
        thursday: { open: '09:00', close: '19:00', closed: false },
        friday: { open: '09:00', close: '19:00', closed: false },
        saturday: { open: '09:00', close: '16:00', closed: false },
        sunday: { open: '09:00', close: '16:00', closed: true },
      });
      setWhatsAppForm({
        instance_name: s.evolution_instance || '',
        api_url: s.evolution_api_url || '',
        api_key: s.evolution_api_key || '',
      });
      setAIForm({
        model: s.ai_model || 'gpt-4o-mini',
        temperature: s.ai_temperature || 0.3,
        max_tokens: s.ai_max_tokens || 500,
        system_prompt: s.ai_system_prompt || '',
      });
      setRemindersForm({
        reminder_24h_enabled: s.reminder_24h_enabled ?? true,
        reminder_2h_enabled: s.reminder_2h_enabled ?? true,
        reminder_manutencao_enabled: s.reminder_manutencao_enabled ?? true,
        reminder_aniversario_enabled: s.reminder_aniversario_enabled ?? true,
        reminder_reativacao_enabled: s.reminder_reativacao_enabled ?? true,
        manutencao_alert_days: s.manutencao_alert_days || 18,
        reativacao_days: s.reativacao_days || 45,
        notify_no_show_client: s.notify_no_show_client ?? false,
        notify_no_show_admin: s.notify_no_show_admin ?? true,
      });
    }
  }, [settingsData]);

  const handleSave = async (data: any) => {
    setIsSaving(true);
    try {
      await updateSettingsMutation.mutateAsync(data);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleReset = async () => {
    if (confirm('Tem certeza? Isso vai restaurar todas as configurações para os valores padrão.')) {
      await resetSettingsMutation.mutateAsync();
    }
  };

  const tabs = [
    { id: 'salon', label: 'Salão', icon: MapPin },
    { id: 'hours', label: 'Horários', icon: Calendar },
    { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
    { id: 'ai', label: 'IA', icon: Bot },
    { id: 'reminders', label: 'Lembretes', icon: Bell },
    { id: 'backup', label: 'Backup', icon: Download },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold">Configurações</h1></div>
          <Button disabled>Salvar</Button>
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
          <h1 className="text-2xl font-bold text-gray-900">Configurações</h1>
          <p className="text-gray-600">Gerencie as configurações do salão</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleReset}>
            <RotateCcw className="w-4 h-4 mr-2" /> Resetar Padrões
          </Button>
          <Button onClick={() => handleSave(getCurrentTabData())} loading={isSaving}>
            <Save className="w-4 h-4 mr-2" /> Salvar Alterações
          </Button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1 bg-gray-100 rounded-lg p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === tab.id
                ? 'bg-white text-primary-700 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'salon' && <SalonTab form={salonForm} setForm={setSalonForm} />}
      {activeTab === 'hours' && <HoursTab form={hoursForm} setForm={setHoursForm} />}
      {activeTab === 'whatsapp' && <WhatsAppTab form={whatsappForm} setForm={setWhatsAppForm} />}
      {activeTab === 'ai' && <AITab form={aiForm} setForm={setAIForm} />}
      {activeTab === 'reminders' && <RemindersTab form={remindersForm} setForm={setRemindersForm} />}
      {activeTab === 'backup' && <BackupTab />}
    </div>
  );
}

function SalonTab({ form, setForm }: any) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Informações do Salão</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="Nome do Salão *" value={form.salon_name} onChange={e => setForm({...form, salon_name: e.target.value})} required />
            <Input label="Telefone" value={form.salon_phone} onChange={e => setForm({...form, salon_phone: e.target.value})} placeholder="(11) 99999-9999" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="E-mail" type="email" value={form.salon_email} onChange={e => setForm({...form, salon_email: e.target.value})} placeholder="contato@salao.com" />
            <Input label="Timezone" value={form.timezone} onChange={e => setForm({...form, timezone: e.target.value})} />
          </div>
          <Input label="Endereço Completo" value={form.salon_address} onChange={e => setForm({...form, salon_address: e.target.value})} placeholder="Rua, Número, Bairro, Cidade, UF, CEP" className="md:col-span-2" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="Chave Pix" value={form.pix_key} onChange={e => setForm({...form, pix_key: e.target.value})} placeholder="chave@pix.com ou CPF/CNPJ" />
            <Input label="URL do Logo" value={form.logo_url} onChange={e => setForm({...form, logo_url: e.target.value})} placeholder="https://..." />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function HoursTab({ form, setForm }: any) {
  const days = [
    { key: 'monday', label: 'Segunda-feira' },
    { key: 'tuesday', label: 'Terça-feira' },
    { key: 'wednesday', label: 'Quarta-feira' },
    { key: 'thursday', label: 'Quinta-feira' },
    { key: 'friday', label: 'Sexta-feira' },
    { key: 'saturday', label: 'Sábado' },
    { key: 'sunday', label: 'Domingo' },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Horários de Funcionamento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {days.map((day) => {
            const dayData = form[day.key] || { open: '09:00', close: '19:00', closed: false };
            return (
              <div key={day.key} className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="w-36 font-medium text-gray-900">{day.label}</div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={dayData.closed}
                    onChange={(e) => setForm(prev => ({ ...prev, [day.key]: { ...prev[day.key], closed: e.target.checked } }))}
                    className="w-4 h-4 text-primary-600 rounded"
                  />
                  <span className="text-sm text-gray-600">Fechado</span>
                </label>
                <div className="flex items-center gap-2 ml-auto">
                  <Input type="time" value={dayData.open} onChange={e => setForm(prev => ({ ...prev, [day.key]: { ...prev[day.key], open: e.target.value } }))} className="w-32" disabled={dayData.closed} />
                  <span className="text-gray-400">até</span>
                  <Input type="time" value={dayData.close} onChange={e => setForm(prev => ({ ...prev, [day.key]: { ...prev[day.key], close: e.target.value } }))} className="w-32" disabled={dayData.closed} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

function WhatsAppTab({ form, setForm }: any) {
  const [showKey, setShowKey] = useState(false);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Integração WhatsApp (Evolution API)</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="Nome da Instância" value={form.instance_name} onChange={e => setForm({...form, instance_name: e.target.value})} placeholder="salon-crm" />
            <Input label="URL da API" value={form.api_url} onChange={e => setForm({...form, api_url: e.target.value})} placeholder="https://evolution.seu-dominio.com" />
          </div>
          <div className="relative">
            <label className="label">API Key</label>
            <div className="relative">
              <Input
                type={showKey ? 'text' : 'password'}
                value={form.api_key}
                onChange={e => setForm({...form, api_key: e.target.value})}
                placeholder="Sua chave da Evolution API"
                className="pr-12"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="font-medium text-blue-900 mb-2">Como configurar:</p>
            <ol className="list-decimal list-inside text-sm text-blue-800 space-y-1">
              <li>Instale a Evolution API em um servidor/VPS</li>
              <li>Configure a instância com o nome definido acima</li>
              <li>Conecte o WhatsApp escaneando o QR Code</li>
              <li>Configure o webhook para: <code className="bg-white px-1 rounded">{window.location.origin}/webhook/whatsapp</code></li>
              <li>Defina o secret do webhook nas configurações da Evolution API</li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AITab({ form, setForm }: any) {
  const [showPrompt, setShowPrompt] = useState(false);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Configurações da IA</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Select label="Modelo" value={form.model} onValueChange={v => setForm({...form, model: v})}>
              <Select.Option value="gpt-4o-mini">GPT-4o Mini (Recomendado)</Select.Option>
              <Select.Option value="gpt-4o">GPT-4o</Select.Option>
              <Select.Option value="gpt-3.5-turbo">GPT-3.5 Turbo</Select.Option>
              <Select.Option value="claude-3-haiku">Claude 3 Haiku</Select.Option>
              <Select.Option value="claude-3.5-sonnet">Claude 3.5 Sonnet</Select.Option>
            </Select>
            <Input label="Temperature" type="number" step="0.1" min="0" max="1" value={form.temperature} onChange={e => setForm({...form, temperature: parseFloat(e.target.value)})} />
            <Input label="Max Tokens" type="number" min="100" max="4000" value={form.max_tokens} onChange={e => setForm({...form, max_tokens: parseInt(e.target.value)})} />
          </div>

          <div>
            <label className="label">System Prompt</label>
            <div className="relative">
              <Textarea
                value={form.system_prompt}
                onChange={e => setForm({...form, system_prompt: e.target.value})}
                rows={15}
                placeholder="Prompt do sistema da IA..."
              />
              <button
                type="button"
                className="absolute bottom-2 right-2 text-xs text-primary-600 hover:underline"
                onClick={() => setShowPrompt(!showPrompt)}
              >
                {showPrompt ? 'Ocultar' : 'Ver padrão'}
              </button>
            </div>
            {showPrompt && (
              <div className="mt-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <p className="font-medium text-gray-900 mb-2">Prompt Padrão (referência):</p>
                <pre className="text-xs text-gray-600 whitespace-pre-wrap max-h-60 overflow-auto">{DEFAULT_SYSTEM_PROMPT({})}</pre>
              </div>
            )}
          </div>

          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <p className="font-medium text-purple-900 mb-2">Dicas de Configuração:</p>
            <ul className="list-disc list-inside text-sm text-purple-800 space-y-1">
              <li><strong>Temperature:</strong> 0.3 é ideal para respostas consistentes. Valores maiores = mais criativo.</li>
              <li><strong>Max Tokens:</strong> 500 é suficiente para respostas de agendamento. Aumente se precisar de respostas longas.</li>
              <li><strong>System Prompt:</strong> Personalize as regras de negócio do seu salão aqui.</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RemindersTab({ form, setForm }: any) {
  const reminderConfigs = [
    { key: 'reminder_24h_enabled', label: 'Lembrete 24h antes', templateKey: 'reminder_24h_template', default: 'Oi {{nome}}! Lembrando do seu agendamento de {{servico}} amanhã às {{hora}} com {{profissional}}. Responda 1 para confirmar ou 2 para reagendar. 💅' },
    { key: 'reminder_2h_enabled', label: 'Lembrete 2h antes', templateKey: 'reminder_2h_template', default: 'Oi {{nome}}! Seu horário de {{servico}} é daqui a 2h ({{hora}}) com {{profissional}}. Te esperamos! ✨' },
    { key: 'reminder_manutencao_enabled', label: 'Alerta Manutenção', templateKey: 'reminder_manutencao_template', default: 'Oi {{nome}}! Já faz {{dias}} dias desde seu {{servico_anterior}}. Que tal agendar a manutenção? Responda aqui! 😊', extra: <Input label="Dias após alongamento" type="number" min="1" max="60" value={form.manutencao_alert_days} onChange={e => setForm({...form, manutencao_alert_days: parseInt(e.target.value)})} /> },
    { key: 'reminder_aniversario_enabled', label: 'Parabéns Aniversário', templateKey: 'reminder_aniversario_template', default: 'Parabéns {{nome}}! 🎉 Feliz aniversário! Seu presente: 20% OFF no próximo atendimento. Agende este mês e use o cupom ANIVERSARIO20. 🎁' },
    { key: 'reminder_reativacao_enabled', label: 'Reativação Clientes', templateKey: 'reminder_reativacao_template', default: 'Oi {{nome}}! Sentimos sua falta! Faz {{dias_sem_vir}} dias que não nos visita. Volta pra gente? Temos horários livres! 💕', extra: <Input label="Dias inativo para reativação" type="number" min="1" max="180" value={form.reativacao_days} onChange={e => setForm({...form, reativacao_days: parseInt(e.target.value)})} /> },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Configuração de Lembretes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {reminderConfigs.map((reminder) => (
            <div key={reminder.key} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form[reminder.key]}
                      onChange={(e) => setForm(prev => ({ ...prev, [reminder.key]: e.target.checked }))}
                      className="w-4 h-4 text-primary-600 rounded"
                    />
                    <span className="font-medium text-gray-900">{reminder.label}</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Textarea
                  label="Template da Mensagem"
                  value={form[reminder.templateKey] || reminder.default}
                  onChange={(e) => setForm(prev => ({ ...prev, [reminder.templateKey]: e.target.value }))}
                  rows={3}
                  placeholder={reminder.default}
                />
                {reminder.extra}
              </div>

              <div className="mt-3 p-3 bg-gray-50 rounded-lg text-sm text-gray-600">
                <strong>Variáveis disponíveis:</strong>
                <span className="ml-2 font-mono text-gray-700">{{nome}}</span>,
                <span className="font-mono text-gray-700">{{servico}}</span>,
                <span className="font-mono text-gray-700">{{hora}}</span>,
                <span className="font-mono text-gray-700">{{profissional}}</span>,
                <span className="font-mono text-gray-700">{{dias}}</span>,
                <span className="font-mono text-gray-700">{{servico_anterior}}</span>,
                <span className="font-mono text-gray-700">{{dias_sem_vir}}</span>,
                <span className="font-mono text-gray-700">{{ultima_visita}}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Additional Settings */}
      <Card>
        <CardHeader><CardTitle>Outras Notificações</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.notify_no_show_client}
                onChange={e => setForm(prev => ({ ...prev, notify_no_show_client: e.target.checked }))}
                className="w-4 h-4 text-primary-600 rounded"
              />
              <span className="text-sm text-gray-700">Notificar cliente no No-Show</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.notify_no_show_admin}
                onChange={e => setForm(prev => ({ ...prev, notify_no_show_admin: e.target.checked }))}
                className="w-4 h-4 text-primary-600 rounded"
              />
              <span className="text-sm text-gray-700">Notificar admin no No-Show</span>
            </label>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function BackupTab() {
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      toast.info('Exportação em desenvolvimento');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      toast.info('Importação em desenvolvimento');
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Backup e Restauração</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h4 className="font-medium text-gray-900 mb-3">Exportar Dados</h4>
            <p className="text-sm text-gray-600 mb-4">Baixe um arquivo JSON com todos os dados do salão (clientes, agendamentos, serviços, financeiro, configurações).</p>
            <Button onClick={handleExport} loading={isExporting} variant="primary">
              <Download className="w-4 h-4 mr-2" /> Exportar Backup (JSON)
            </Button>
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h4 className="font-medium text-gray-900 mb-3">Importar Dados</h4>
            <p className="text-sm text-gray-600 mb-4">Faça upload de um arquivo de backup JSON para restaurar os dados. <strong className="text-red-600">Atenção: isso substituirá todos os dados atuais.</strong></p>
            <div className="flex items-center gap-4">
              <input
                type="file"
                accept=".json"
                onChange={handleImport}
                className="input"
                disabled={isImporting}
              />
              <Button onClick={() => {}} loading={isImporting} disabled>
                <Upload className="w-4 h-4 mr-2" /> Importar
              </Button>
            </div>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h5 className="font-medium text-yellow-900 mb-2">⚠️ Importante</h5>
            <ul className="list-disc list-inside text-sm text-yellow-800 space-y-1">
              <li>Faça backup antes de importar</li>
              <li>A importação substitui TODOS os dados</li>
              <li>Não é possível desfazer a importação</li>
              <li>Teste em ambiente de desenvolvimento primeiro</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Helper functions and constants
const DEFAULT_SYSTEM_PROMPT = (salonSettings: any) => `# IDENTIDADE
Você é a assistente virtual do salão de manicure.
Seu tom: amigável, profissional, acolhedor.`;

function getCurrentTabData() {
  // This would need to be implemented based on the active tab
  return {};
}