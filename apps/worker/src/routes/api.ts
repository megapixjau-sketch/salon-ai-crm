/**
 * API Routes - REST API para Dashboard
 * Todas protegidas por auth middleware
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { requireAdmin, requireOwnDataOrAdmin } from '../middleware/auth';
import { apiRateLimiter, aiRateLimiter } from '../middleware/rate-limiter';

// Importar handlers
import { appointmentHandlers } from '../handlers/appointments';
import { clientHandlers } from '../handlers/clients';
import { serviceHandlers } from '../handlers/services';
import { professionalHandlers } from '../handlers/professionals';
import { financeHandlers } from '../handlers/finance';
import { reportHandlers } from '../handlers/reports';
import { calendarHandlers } from '../handlers/calendar';
import { aiHandlers } from '../handlers/ai';
import { settingsHandlers } from '../handlers/settings';
import { dashboardHandlers } from '../handlers/dashboard';
import { whatsappHandlers } from '../handlers/whatsapp';

const api = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Rate limiter para API
api.use('*', apiRateLimiter);

// ============================================
// DASHBOARD
// ============================================

api.get('/dashboard/stats', dashboardHandlers.getStats);
api.get('/dashboard/upcoming', dashboardHandlers.getUpcomingAppointments);
api.get('/dashboard/alerts', dashboardHandlers.getAlerts);

// ============================================
// APPOINTMENTS
// ============================================

api.get('/appointments', appointmentHandlers.list);
api.post('/appointments', appointmentHandlers.create);
api.get('/appointments/:id', appointmentHandlers.getById);
api.patch('/appointments/:id', appointmentHandlers.update);
api.delete('/appointments/:id', appointmentHandlers.delete);
api.post('/appointments/:id/reschedule', appointmentHandlers.reschedule);
api.post('/appointments/:id/cancel', appointmentHandlers.cancel);
api.post('/appointments/:id/complete', appointmentHandlers.complete);
api.post('/appointments/:id/no-show', appointmentHandlers.markNoShow);

// ============================================
// CLIENTS
// ============================================

api.get('/clients', clientHandlers.list);
api.post('/clients', clientHandlers.create);
api.get('/clients/:id', clientHandlers.getById);
api.patch('/clients/:id', clientHandlers.update);
api.delete('/clients/:id', clientHandlers.delete);
api.get('/clients/:id/history', clientHandlers.getHistory);
api.get('/clients/:id/upcoming', clientHandlers.getUpcoming);
api.post('/clients/:id/visit', clientHandlers.registerVisit); // Atendimento avulso

// ============================================
// SERVICES
// ============================================

api.get('/services', serviceHandlers.list);
api.post('/services', serviceHandlers.create);
api.get('/services/:id', serviceHandlers.getById);
api.patch('/services/:id', serviceHandlers.update);
api.delete('/services/:id', serviceHandlers.delete);

// ============================================
// PROFESSIONALS
// ============================================

api.get('/professionals', professionalHandlers.list);
api.post('/professionals', requireAdmin, professionalHandlers.create);
api.get('/professionals/:id', professionalHandlers.getById);
api.patch('/professionals/:id', requireAdmin, professionalHandlers.update);
api.delete('/professionals/:id', requireAdmin, professionalHandlers.delete);

// ============================================
// FINANCE
// ============================================

api.get('/transactions', financeHandlers.list);
api.post('/transactions', financeHandlers.create);
api.get('/transactions/:id', financeHandlers.getById);
api.patch('/transactions/:id', financeHandlers.update);
api.delete('/transactions/:id', financeHandlers.delete);
api.get('/finance/summary', financeHandlers.getSummary);
api.get('/finance/commissions', requireAdmin, financeHandlers.getCommissions);
api.post('/finance/commissions/:id/pay', requireAdmin, financeHandlers.markCommissionPaid);

// ============================================
// REPORTS
// ============================================

api.get('/reports/revenue', reportHandlers.getRevenue);
api.get('/reports/occupancy', reportHandlers.getOccupancy);
api.get('/reports/clients', reportHandlers.getClients);
api.get('/reports/commissions', requireAdmin, reportHandlers.getCommissions);
api.get('/reports/export/:type', reportHandlers.exportReport);

// ============================================
// CALENDAR
// ============================================

api.get('/calendar/availability', calendarHandlers.getAvailability);
api.get('/calendar/week', calendarHandlers.getWeekView);
api.get('/calendar/day', calendarHandlers.getDayView);
api.get('/calendar/slots', calendarHandlers.getSlots);

// ============================================
// AI / CHAT
// ============================================

api.use('/ai/*', aiRateLimiter);

api.post('/ai/chat', aiHandlers.chat);
api.get('/ai/conversations', aiHandlers.listConversations);
api.get('/ai/conversations/:id', aiHandlers.getConversation);
api.post('/ai/conversations/:id/takeover', aiHandlers.takeoverConversation);
api.get('/ai/knowledge-base', aiHandlers.getKnowledgeBase);
api.post('/ai/knowledge-base', requireAdmin, aiHandlers.createKnowledgeEntry);
api.patch('/ai/knowledge-base/:id', requireAdmin, aiHandlers.updateKnowledgeEntry);
api.delete('/ai/knowledge-base/:id', requireAdmin, aiHandlers.deleteKnowledgeEntry);
api.get('/ai/prompt', requireAdmin, aiHandlers.getPrompt);
api.put('/ai/prompt', requireAdmin, aiHandlers.updatePrompt);
api.get('/ai/logs', requireAdmin, aiHandlers.getFunctionLogs);

// ============================================
// SETTINGS
// ============================================

api.get('/settings', settingsHandlers.get);
api.put('/settings', requireAdmin, settingsHandlers.update);

// ============================================
// WHATSAPP
// ============================================

api.get('/whatsapp/status', whatsappHandlers.getStatus);
api.post('/whatsapp/send', whatsappHandlers.sendMessage);
api.post('/whatsapp/test-template', requireAdmin, whatsappHandlers.testTemplate);

export { api };
export { api as apiRoutes };