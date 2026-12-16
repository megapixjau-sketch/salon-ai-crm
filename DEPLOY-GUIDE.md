# Salon Beauty CRM - Guia de Deploy

## Visão geral

Este é um **CRM completo para salão de manicure** com interface elegante e moderna, contendo:

- **Dashboard** com estatísticas em tempo real e 3 visualizações de calendário navegáveis
- **Clientes** - Cadastro, busca e gerenciamento completo
- **Agenda** - Sistema de agendamento com horários e serviços
- **Financeiro** - Controle de receita e lucro com lançamentos de vendas
- **Relatórios** - Análises de serviços, clientes e faturamento

### Design Moderno
- ✨ Interface clean com cores roxo/rosa sofisticadas
- 📱 Totalmente responsivo (funciona em mobile e desktop)
- 🎨 Design system com variáveis CSS consistentes
- 📅 **3 visualizações de calendário com interatividade total**

## Passo a Passo do Deploy

### 1. Criar Repositório no GitHub

1. Acesse [github.com](https://github.com) e faça login
2. Clique em "New" (novo repositório)
3. Dê um nome (ex: `salon-beauty-crm`, `gestao-manicure`)
4. **Não inicialize** com README, .gitignore ou license
5. Clique em "Create repository"

### 2. Enviar Arquivos

#### Opção A: Via Interface Web (Mais Simples)

1. No novo repositório, copie os comandos do GitHub
2. Baixe/ copie o arquivo `index.html` para seu computador
3. No GitHub, arrastre o `index.html` para a área de upload
4. Confirme o commit quando pedido

#### Opção B: Terminal Git

```bash
git init
git add index.html
git commit -m "Salon Beauty CRM - Sistema de gestão completo com calendar interativo"
git remote add origin git@github.com:seu-usuario/salon-beauty-crm.git
git branch -M main
git push -u origin main
```

### 3. Conectar Cloudflare Pages

1. Acesse [cloudflare.com/pages](https://cloudflare.com/pages) e faça login
2. Clique em "Start a new project"
3. Escolha "Git" como fonte
4. Selecione seu repositório GitHub na lista
5. O Cloudflare detectará automaticamente (HTML simples)
6. Clique em "Start Deploy"

### 4. Aguardar o Deploy

- Em 1-3 minutos, seu CRM estará online
- URL: `seu-nome.seuprojeto.pages.dev`
- **SSL incluso automaticamente**

## ✨ Funcionalidades Principais

### Dashboard (Página Inicial)
- **Estatísticas rápidas**: Total de clientes, agendamentos da semana, faturamento, clientes frequentes
- **3 Visualizações de Calendário** (toggle entre elas):
  - **📅 Mensal** - Grade 7×6 com dots coloridos; clicar em dia sem agendamento abre modal de agendamento
  - **📆 Semanal** - 7 dias (Seg-Sab) com eventos; cada evento clicável para re-agendamento
  - **📇 Diária** - Grade 24h × 7 dias; horários 00:00-23:00; slots clicáveis para agendar novo compromisso
- **Navegação**: Setas para mudar de mês/semana, clicar em abas para alternar views
- **Cards responsivos**: Estatísticas com ícones e números em destaque

### Como Interagir com o Calendário

#### No modo Mensal:
- Clique em qualquer dia do mês
- Se o dia não tem agendamento, um modal será aberto com formulário preenchido com a data selecionada
- Preencha: Cliente, Serviço, Horário e clique em "Agendar"
- Dias com agendamentos existentes mostram dots coloridos e contagem

#### No modo Semanal:
- Cada dia da semana mostra eventos/agendamentos
- Clique em um evento existente para ver detalhes (ou re-agendar)
- Clique em "Nenhum agendamento" para abrir modal de agendamento novo

#### No modo Diário:
- Grade 24 horas × 7 dias da semana
- Horários das 00:00 às 23:00
- Slots livres (brancos) são clicáveis - abra o modal de agendamento clicando no horário desejado
- Slots ocupados (rosa/roxo) indicam horários já reservados

### Módulo de Clientes
- **Cadastro completo**: Nome, telefone, e-mail, data de nascimento
- **Tabela pesquisável**: Listar todos clientes cadastrados
- **Detalhes em modal**: Ver histórico de atendimentos por cliente
- **Registrar novo atendimento**: Atualizar último atendimento e contador

### Agenda de Atendimentos
- **Novo agendamento**: Selecionar cliente, data, horário e serviço (também pelo calendário)
- **Lista de agendamentos**: Mostrar próximos compromissos
- **Exclusão**: Remover agendamentos quando necessário

### Controle Financeiro
- **Receita total**: Calculada automaticamente de todas as vendas
- **Lucro líquido**: 80% da receita (simulação de custos)
- **Lançamento de vendas**: Selecionar cliente, serviço e forma de pagamento (PIX, Cartão, Dinheiro, Transferência)
- **Visão geral**: Cartões estilizados com receita e lucro

### Relatórios
- **Período configurável**: 7, 30, 90 dias ou todos os tempos
- **Tipos de relatório**:
  - Serviços Mais Vendidos - Top 5 serviços mais solicitados
  - Clientes Mais Frequentes - Quem mais frequenta o salão
  - Faturamento por Dia - Evolução diária dos últimos 7/30/90 dias
- **Resultados em tabela**: Detalhes completos para cada relatório

## 🎨 Personalização

### 1. Alterar Cores do Tema

No topo do `index.html`, modifique as variáveis CSS no seletor `:root`:

```css
:root {
    --primary: #8b5cf6;      /* Roxo - pode mudar para sua cor favorita */
    --secondary: #ec4899;    /* Rosa claro */
    --background: #f0f2f5;   /* Cor de fundo geral */
    --card: #ffffff;         /* Cards e modais */
    --muted: #64748b;        /* Texto secundário */
    --border: #e2e8f0;       /* Bordas */
}
```

As cores padrão são **roxo (#8b5cf6)** e **rosa claro (#ec4899)** que transmitem sofisticação e combinam com o universo beauty/salon.

### 2. Adicionar/Alterar Serviços

No `index.html`, encontre a array `servicos` no JavaScript (após a função `carregarDados()`):

```javascript
servicos: [
    { id: 1, nome: 'Manicure Clássica', preco: 80, duracao: 60 },
    { id: 2, nome: 'Pedição Completa', preco: 100, duracao: 90 },
    { id: 3, nome: 'Alongamento de Unhas', preco: 250, duracao: 120 },
    { id: 4, nome: 'Design Artístico', preco: 150, duracao: 90 },
    { id: 5, nome: 'Removedor de Esmalte', preco: 25, duracao: 30 },
    { id: 6, nome: 'Tratamento Hidratante', preco: 60, duracao: 45 }
]
```

Adicione ou modifique serviços alterando o `nome`, `preco` (em Reais) e `duracao` (em minutos).

### 3. Mudar Horário de Funcionamento

O calendário diário exibe horários de 00:00 a 23:00. Para mudar:

- No `renderizarCalendarioDiario()` function, a loop `for (let h = 0; h < 24; h++)` controla as horas
- Modifique ou filtre conforme sua operação (ex: abrir às 9h, fechar às 19h)

### 4. Conectar Firebase (Dados na Nuvem)

⚠️ **Opcional** - Para transformar em sistema multi-usuário com dados salvos na nuvem:

1. Crie conta no [Firebase](https://firebase.google.com)
2. Crie um novo projeto e ative o Firestore Database
3. No `index.html`, substitua as funções `carregarDados()` e `salvarDados()` por código Firebase

Exemplo simplificado - adicione no topo do script (após as variáveis globais):

```javascript
// Configuração Firebase (obtenda no console do Firebase)
const firebaseConfig = {
    apiKey: "SUA_API_KEY",
    authDomain: "SEU-PROJETO.firebaseapp.com",
    projectId: "SEU-PROJETO",
    storageBucket: "SEU-PROJETO.appspot.com",
    messagingSenderId: "SEU_ID",
    appId: "SEU_APP_ID"
};

// Inicializar Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.0/firebase-app.js";
import { getFirestore, collection, getDocs, addDoc } from "https://www.gstatic.com/firebasejs/9.6.0/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Substituir salvarDados:
function salvarNoFirebase(dados, caminho) {
    return addDoc(collection(db, caminho), dados);
}

// Substituir carregarDados:
function carregarDoFirebase(caminho) {
    const querySnapshot = await getDocs(collection(db, caminho));
    return querySnapshot.docs.map(doc => doc.data());
}
```

### 4. O fluxo de agendamento pelo calendário

O sistema agora suporta agendamento direto pelo calendário em 3 modos:

1. **Clique no calendário mensal** em um dia sem compromisso → modal abre com data preenchida
2. **Clique em "Nenhum agendamento" no semanal** → modal abre com data preenchida
3. **Clique em horário livre no diário** → modal abre com data e hora preenchidas

Em todos os casos, o formulário solicita: Cliente → Serviço → Horário → Confirmação.

## 📱 Como Usar Após o Deploy

### Primeiros Passos

1. **Acesse seu CRM**: Use o URL fornecido pelo Cloudflare
2. **Cadastre seus primeiros clientes**: Use o formulário no painel "Clientes"
3. **Teste o calendário**: Clique em diferentes dias nas 3 visualizações
4. **Faça primeiro agendamento**: Use o formulário ou o calendário

### Navegando pelo Sistema

- **Usar as abas no topo**: Dashboard, Clientes, Agenda, Financeiro, Relatórios
- **Alternar visualizações de calendário**: No Dashboard, as 3 views são acessíveis
- **Clique em datas do calendário** para agendar rapidamente

### Dicas para o Dia a Dia

- **Salve os dados**: Os dados ficam no localStorage do navegador do usuário
- **Teste em modo anônimo**: Para testar sem afetar seus dados salvos
- **Backup periódico**: Exporte os dados consultando `localStorage.getItem('salon_beauty_crm_v2')` no console do navegador
- **Responda rapidamente**: O sistema foi desenvolvido para agilizar o atendimento

## ⚠️ Limitações Importantes

- **Dados por navegador**: Ficam no localStorage. Se o usuário limpar o cache ou trocar de computador, os dados são perdidos
- **Não é multi-usuário por padrão**: Cada usuário tem seu próprio banco de dados local
- **Para produção**: Considere conectar Firebase ou Supabase para dados na nuvem compartilhados

## 📋 Estrutura de Arquivos

Seu repositório deve conter apenas:

```
/
├── index.html    ← TODO o sistema (HTML, CSS e JavaScript em um único arquivo com 3 views de calendar interativas)
└── (opcional) README.md
```

## 🆘 Suporte

- **Documentação Cloudflare**: [pages.cloudflare.com]
- **Firebase Docs**: [firebase.google.com/docs]
- **Este CRM** foi desenvolvido para ser auto-gestível - basta fazer o deploy e começar a usar!

---

**Desenvolvido com Claude • Design Moderno • 3 Visualizações de Calendário Interativas • Hospedado na Cloudflare Pages**