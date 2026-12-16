import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Send, Bot, MessageSquare, Search, Settings, Trash2, Edit, Plus, Copy, Check, AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Textarea } from '../components/ui/Input';

export function IAChatPage() {
  const [activeTab, setActiveTab] = useState<'conversations' | 'knowledge' | 'prompt' | 'logs'>('conversations');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedConversation, setSelectedConversation] = useState<any>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch data
  const { data: conversationsData, isLoading: conversationsLoading } = useQuery({
    queryKey: ['aiConversations', 1, 50],
    queryFn: () => api.getConversations(1, 50),
  });

  const { data: knowledgeData, isLoading: knowledgeLoading } = useQuery({
    queryKey: ['aiKnowledgeBase'],
    queryFn: () => api.getKnowledgeBase(),
  });

  const { data: promptData, isLoading: promptLoading } = useQuery({
    queryKey: ['aiPrompt'],
    queryFn: () => api.getPrompt(),
  });

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['aiLogs', 1, 50],
    queryFn: () => api.getFunctionLogs(1, 50),
  });

  // Mutations
  const queryClient = useQueryClient();

  const sendChatMutation = useMutation({
    mutationFn: (data: { messages: Array<{ role: string; content: string }>; client_phone?: string }) => api.chatWithAI(data),
    onSuccess: (response) => {
      if (response.success) {
        setChatMessages(prev => [...prev, { role: 'assistant', content: response.data.message }]);
      }
    },
    onError: (error) => {
      toast.error('Erro ao enviar mensagem');
      setChatMessages(prev => prev.slice(0, -1)); // Remove user message on error
    },
    onSettled: () => setIsChatLoading(false),
  });

  const createKnowledgeMutation = useMutation({
    mutationFn: (data: any) => api.createKnowledgeEntry(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aiKnowledgeBase'] });
      toast.success('Entrada criada!');
      setShowKnowledgeModal(false);
      setKnowledgeForm({ category: '', question: '', answer: '', keywords: [] });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao criar'),
  });

  const updateKnowledgeMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateKnowledgeEntry(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aiKnowledgeBase'] });
      toast.success('Entrada atualizada!');
      setShowKnowledgeModal(false);
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar'),
  });

  const deleteKnowledgeMutation = useMutation({
    mutationFn: (id: string) => api.deleteKnowledgeEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aiKnowledgeBase'] });
      toast.success('Entrada excluída!');
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao excluir'),
  });

  const updatePromptMutation = useMutation({
    mutationFn: (prompt: string) => api.updatePrompt(prompt),
    onSuccess: () => {
      toast.success('Prompt atualizado!');
      queryClient.invalidateQueries({ queryKey: ['aiPrompt'] });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar prompt'),
  });

  const takeoverMutation = useMutation({
    mutationFn: (clientId: string) => api.takeoverConversation(clientId),
    onSuccess: () => {
      toast.success('Conversa assumida!');
      queryClient.invalidateQueries({ queryKey: ['aiConversations'] });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao assumir'),
  });

  // Chat functions
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMessage = chatInput.trim();
    setChatMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setChatInput('');
    setIsChatLoading(true);

    // Use selected conversation's client phone if available
    const phone = selectedConversation?.client_phone;
    await sendChatMutation.mutateAsync({
      messages: [...chatMessages, { role: 'user', content: userMessage }, { role: 'assistant', content: '' }],
      client_phone: phone,
    });
  };

  const openConversation = (conv: any) => {
    setSelectedConversation(conv);
    setIsChatOpen(true);
    // Load conversation history
    api.getConversation(conv.client_id).then(response => {
      if (response.success) {
        const formatted = response.data.messages.map((m: any) => ({
          role: m.direction === 'inbound' ? 'user' : 'assistant',
          content: m.content,
        }));
        setChatMessages(formatted);
      }
    });
  };

  const closeChat = () => {
    setIsChatOpen(false);
    setSelectedConversation(null);
    setChatMessages([]);
  };

  // Knowledge base modal state
  const [showKnowledgeModal, setShowKnowledgeModal] = useState(false);
  const [editingKnowledge, setEditingKnowledge] = useState<any>(null);
  const [knowledgeForm, setKnowledgeForm] = useState({
    category: '',
    question: '',
    answer: '',
    keywords: [] as string[],
  });
  const [newKeyword, setNewKeyword] = useState('');

  const openKnowledgeModal = (entry?: any) => {
    if (entry) {
      setEditingKnowledge(entry);
      setKnowledgeForm({
        category: entry.category,
        question: entry.question,
        answer: entry.answer,
        keywords: entry.keywords ? JSON.parse(entry.keywords) : [],
      });
    } else {
      setEditingKnowledge(null);
      setKnowledgeForm({ category: '', question: '', answer: '', keywords: [] });
    }
    setShowKnowledgeModal(true);
  };

  const handleKeywordAdd = () => {
    if (newKeyword.trim() && !knowledgeForm.keywords.includes(newKeyword.trim())) {
      setKnowledgeForm(prev => ({ ...prev, keywords: [...prev.keywords, newKeyword.trim()] }));
      setNewKeyword('');
    }
  };

  const handleKeywordRemove = (keyword: string) => {
    setKnowledgeForm(prev => ({ ...prev, keywords: prev.keywords.filter(k => k !== keyword) }));
  };

  const handleKnowledgeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...knowledgeForm, keywords: JSON.stringify(knowledgeForm.keywords) };
    if (editingKnowledge) {
      updateKnowledgeMutation.mutate({ id: editingKnowledge.id, data });
    } else {
      createKnowledgeMutation.mutate(data);
    }
  };

  // Prompt editor state
  const [promptText, setPromptText] = useState(promptData?.data?.prompt || '');

  // Logs filter
  const [logFilter, setLogFilter] = useState('');

  if (conversationsLoading || knowledgeLoading || promptLoading || logsLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold">IA Chat</h1></div>
          <Button disabled>Nova entrada</Button>
        </div>
        <Card className="h-96" />
      </div>
    );
  }

  const conversations = conversationsData?.data || [];
  const knowledgeEntries = knowledgeData?.data || [];
  const logs = logsData?.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">IA Chat</h1>
          <p className="text-gray-600">Gerencie a inteligência artificial do salão</p>
        </div>
        {activeTab === 'knowledge' && (
          <Button onClick={() => openKnowledgeModal()}>
            <Plus className="w-4 h-4 mr-2" /> Nova Entrada
          </Button>
        )}
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
        {([
          { id: 'conversations', label: 'Conversas', icon: MessageSquare },
          { id: 'knowledge', label: 'Base Conhecimento', icon: Bot },
          { id: 'prompt', label: 'Prompt Editor', icon: Settings },
          { id: 'logs', label: 'Logs Function', icon: FileText },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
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
      {activeTab === 'conversations' && (
        <div className="flex h-[calc(100vh-300px)]">
          {/* Conversations List */}
          <div className="w-full lg:w-1/3 border-r border-gray-200 flex flex-col">
            <div className="p-4 border-b border-gray-200">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Buscar conversas..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {conversationsLoading ? (
                <div className="p-4 space-y-3">
                  {[1,2,3,4,5].map(i => <div key={i} className="h-16 bg-gray-100 rounded animate-pulse" />)}
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p>Nenhuma conversa ainda</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {conversations
                    .filter(c =>
                      c.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      c.client_phone?.includes(searchTerm)
                    )
                    .map((conv: any) => (
                      <button
                        key={conv.client_id}
                        onClick={() => openConversation(conv)}
                        className="w-full p-4 text-left hover:bg-gray-50 transition-colors flex items-start gap-3"
                      >
                        <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-primary-700 font-medium text-sm">
                            {conv.client_name?.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">{conv.client_name}</p>
                          <p className="text-sm text-gray-500 truncate">{conv.client_phone}</p>
                          <p className="text-xs text-gray-400 mt-1">
                            {conv.message_count} msgs • {formatDistanceToNow(new Date(conv.last_message_at), { addSuffix: true, locale: ptBR })}
                          </p>
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>

          {/* Chat Panel */}
          {isChatOpen && selectedConversation && (
            <div className="flex-1 flex flex-col border-l border-gray-200 lg:w-2/3">
              <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{selectedConversation.client_name}</p>
                  <p className="text-sm text-gray-500">{selectedConversation.client_phone}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={closeChat}>
                  Fechar
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={messagesEndRef}>
                {chatMessages.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    <Sparkles className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p>Inicie a conversa</p>
                  </div>
                ) : (
                  chatMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[70%] px-4 py-2 rounded-2xl ${
                        msg.role === 'user'
                          ? 'bg-primary-600 text-white rounded-tr-none'
                          : 'bg-gray-100 text-gray-900 rounded-tl-none'
                      }`}>
                        <p className="text-sm">{msg.content}</p>
                      </div>
                    </div>
                  ))}
                  {isChatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-gray-100 text-gray-900 px-4 py-2 rounded-2xl rounded-tl-none animate-pulse">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                <div ref={messagesEndRef} />
              </div>
              <div className="p-4 border-t border-gray-200">
                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <Input
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    placeholder="Digite uma mensagem..."
                    className="flex-1"
                    disabled={isChatLoading}
                  />
                  <Button type="submit" disabled={isChatLoading || !chatInput.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'knowledge' && (
        <KnowledgeBaseTab
          entries={knowledgeEntries}
          loading={knowledgeLoading}
          onOpenModal={openKnowledgeModal}
          onDelete={deleteKnowledgeMutation.mutate}
        />
      )}

      {activeTab === 'prompt' && (
        <PromptEditorTab
          prompt={promptText}
          onChange={setPromptText}
          onSave={updatePromptMutation.mutate}
          loading={promptLoading || updatePromptMutation.isPending}
        />
      )}

      {activeTab === 'logs' && (
        <LogsTab logs={logs} loading={logsLoading} filter={logFilter} onFilterChange={setLogFilter} />
      )}
    </div>
  );
}

// Knowledge Base Tab
function KnowledgeBaseTab({ entries, loading, onOpenModal, onDelete }: any) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input placeholder="Buscar na base..." className="w-80 pl-10" />
        </div>
        <Button onClick={() => onOpenModal()}>
          <Plus className="w-4 h-4 mr-2" /> Nova Entrada
        </Button>
      </div>

      {loading ? (
        <Card className="h-96 animate-pulse" />
      ) : entries.length === 0 ? (
        <Card className="p-8 text-center">
          <Bot className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Nenhuma entrada na base de conhecimento</p>
          <Button className="mt-4" onClick={() => onOpenModal()}>Criar primeira entrada</Button>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                  <th className="pb-2">Categoria</th>
                  <th className="pb-2">Pergunta</th>
                  <th className="pb-2">Resposta</th>
                  <th className="pb-2">Palavras-chave</th>
                  <th className="pb-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry: any) => (
                  <tr key={entry.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3">
                      <Badge variant="primary" size="sm">{entry.category}</Badge>
                    </td>
                    <td className="py-3 max-w-xs truncate">{entry.question}</td>
                    <td className="py-3 max-w-md truncate text-gray-600">{entry.answer}</td>
                    <td className="py-3">
                      {entry.keywords ? JSON.parse(entry.keywords).map((k: string) => (
                        <Badge key={k} variant="gray" size="sm" className="mr-1">{k}</Badge>
                      )) : '-'}
                    </td>
                    <td className="py-3 text-right">
                      <button onClick={() => onOpenModal(entry)} className="text-primary-600 hover:underline mr-3 text-sm">Editar</button>
                      <button onClick={() => onDelete(entry.id)} className="text-red-600 hover:underline text-sm">Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
    </div>
  );
}

// Prompt Editor Tab
function PromptEditorTab({ prompt, onChange, onSave, loading }: any) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Editor de Prompt do Sistema</h2>
          <p className="text-gray-600">Configure o comportamento da IA</p>
        </div>
        <Button onClick={onSave} loading={loading} variant="primary">
          Salvar Prompt
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          <textarea
            value={prompt}
            onChange={e => onChange(e.target.value)}
            className="w-full h-[500px] font-mono text-sm p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
            placeholder="Digite o prompt do sistema aqui..."
            spellCheck={false}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Variáveis Disponíveis</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="font-medium text-gray-900">Variáveis de Contexto</p>
              <ul className="text-gray-600 mt-2 space-y-1">
                <li><code className="bg-white px-1 rounded">{salon_name}</code> - Nome do salão</li>
                <li><code className="bg-white px-1 rounded">{salon_phone}</code> - Telefone</li>
                <li><code className="bg-white px-1 rounded">{salon_address}</code> - Endereço</li>
                <li><code className="bg-white px-1 rounded">{pix_key}</code> - Chave Pix</li>
              </ul>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="font-medium text-gray-900">Cliente</p>
              <ul className="text-gray-600 mt-2 space-y-1">
                <li><code className="bg-white px-1 rounded">{nome}</code></li>
                <li><code className="bg-white px-1 rounded">{servico}</code></li>
                <li><code className="bg-white px-1 rounded">{hora}</code></li>
                <li><code className="bg-white px-1 rounded">{profissional}</code></li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Logs Tab
function LogsTab({ logs, loading, filter, onFilterChange }: any) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Logs de Function Calling</h2>
        <Input placeholder="Filtrar por função..." value={filter} onChange={e => onFilterChange(e.target.value)} className="w-64" />
      </div>

      {loading ? (
        <Card className="h-96 animate-pulse" />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                  <th className="pb-2">Data/Hora</th>
                  <th className="pb-2">Cliente</th>
                  <th className="pb-2">Função</th>
                  <th className="pb-2">Argumentos</th>
                  <th className="pb-2">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {logs
                  .filter((log: any) => !filter || log.ai_intent?.toLowerCase().includes(filter.toLowerCase()))
                  .map((log: any) => (
                    <tr key={log.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 text-sm text-gray-500">
                        {format(new Date(log.created_at), 'dd/MM HH:mm:ss', { locale: ptBR })}
                      </td>
                      <td className="py-3">
                        <div className="font-medium">{log.client_id ? 'Cliente #' + log.client_id.slice(0, 8) : 'Sistema'}</div>
                        <div className="text-xs text-gray-500">{log.content?.slice(0, 50)}...</div>
                      </td>
                      <td className="py-3">
                        <Badge variant="primary" size="sm">{log.ai_intent || '-'}</Badge>
                      </td>
                      <td className="py-3 max-w-xs">
                        <pre className="text-xs text-gray-600 overflow-auto max-h-20">{log.function_calls}</pre>
                      </td>
                      <td className="py-3 max-w-xs">
                        <pre className="text-xs text-gray-600 overflow-auto max-h-20">{log.ai_response?.slice(0, 200)}...</pre>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </Card>
        )}
    </div>
  );
}

// Imports
import { MessageSquare, Bot, Settings, FileText, Search, Plus, Edit, Trash2, Copy, Check, AlertTriangle, Loader2, Sparkles, MessageSquare as MessageSquareIcon, Bot as BotIcon, Settings as SettingsIcon, FileText as FileTextIcon, Scissors, DollarSign, Users, Calendar, CreditCard, BarChart, TrendingUp, Download, Filter, Calendar as CalendarIcon, Clock, User, MoreVertical, Activity, ArrowRight, Mail, Phone, Calendar as CalendarIcon2 } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { api } from '../../services/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Textarea } from '../components/ui/Input';