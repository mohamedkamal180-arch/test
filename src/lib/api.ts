import { VisitorRequest, User, Settings, AuditLog, Notification } from '../types';

const API_BASE = '/api';

// Helper to get headers with JWT authorization token
function getHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders
  };
  const token = localStorage.getItem('gov_parking_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export const api = {
  // Auth
  async getAuthMode(): Promise<{ mode: 'open' | 'password' }> {
    const res = await fetch(`${API_BASE}/auth/mode`);
    if (!res.ok) throw new Error(`Failed to fetch auth mode (Status: ${res.status})`);
    return res.json();
  },

  async me(): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getHeaders()
    });
    if (!res.ok) {
      throw new Error(`Failed to restore session (Status: ${res.status})`);
    }
    const data = await res.json();
    return data.user;
  },

  async devLogin(role: 'host' | 'admin' | 'security'): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/dev-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Dev login failed');
    }
    const data = await res.json();
    if (data.token) {
      localStorage.setItem('gov_parking_token', data.token);
    }
    return data.user;
  },

  async login(username: string, pass: string): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, pass })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Login failed');
    }
    const data = await res.json();
    if (data.token) {
      localStorage.setItem('gov_parking_token', data.token);
    }
    return data.user;
  },

  async register(username: string, pass: string, name: string, profile?: any): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, pass, name, profile })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Registration failed');
    }
    const data = await res.json();
    if (data.token) {
      localStorage.setItem('gov_parking_token', data.token);
    }
    return data.user;
  },

  async updateProfile(username: string, name: string, profile?: any): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ username, name, profile })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update profile');
    }
    const data = await res.json();
    return data.user;
  },

  async updatePassword(username: string, curPass: string, newPass: string): Promise<void> {
    const res = await fetch(`${API_BASE}/auth/password`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ username, curPass, newPass })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update password');
    }
  },

  // Settings
  async getSettings(): Promise<Settings> {
    const res = await fetch(`${API_BASE}/settings`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to fetch settings (Status: ${res.status})`);
    return res.json();
  },

  async updateSettings(updatedSettings: Partial<Settings>, actorName: string, actorRole: string): Promise<Settings> {
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ updatedSettings, actorName, actorRole })
    });
    if (!res.ok) throw new Error(`Failed to update settings (Status: ${res.status})`);
    return res.json();
  },

  // Accounts (Admins)
  async getAccounts(): Promise<User[]> {
    const res = await fetch(`${API_BASE}/accounts`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to fetch accounts (Status: ${res.status})`);
    return res.json();
  },

  async addAccount(user: User, actorName: string): Promise<User[]> {
    const res = await fetch(`${API_BASE}/accounts`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ user, actorName })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to add account');
    }
    return res.json();
  },

  async updateAccount(username: string, updatedUser: Partial<User>, actorName: string): Promise<User[]> {
    const res = await fetch(`${API_BASE}/accounts/${username}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ updatedUser, actorName })
    });
    if (!res.ok) throw new Error(`Failed to update account (Status: ${res.status})`);
    return res.json();
  },

  async deleteAccount(username: string, actorName: string): Promise<User[]> {
    const res = await fetch(`${API_BASE}/accounts/${username}`, {
      method: 'DELETE',
      headers: getHeaders(),
      body: JSON.stringify({ actorName })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to delete account');
    }
    return res.json();
  },

  // Requests with optional server-side pagination parameters
  async getRequests(role: string, username?: string, page = 1, limit = 500): Promise<VisitorRequest[]> {
    let url = `${API_BASE}/requests?role=${role}&page=${page}&limit=${limit}`;
    if (username) url += `&username=${username}`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to fetch requests (Status: ${res.status})`);
    const result = await res.json();
    // Return direct array for compatibility, check if paginated wrapped
    return Array.isArray(result) ? result : (result.data || []);
  },

  async createRequest(requestData: any): Promise<VisitorRequest> {
    const res = await fetch(`${API_BASE}/requests`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(requestData)
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create request');
    }
    return res.json();
  },

  async updateRequest(id: string, updatedData: any, actorName: string, actorRole: string): Promise<VisitorRequest> {
    const res = await fetch(`${API_BASE}/requests/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ updatedData, actorName, actorRole })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update request');
    }
    return res.json();
  },

  async decideRequest(id: string, action: string, data: { note?: string; spots?: string[]; actorName: string; actorRole: string; index?: number }): Promise<VisitorRequest> {
    const res = await fetch(`${API_BASE}/requests/${id}/decide`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ action, ...data })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to save request decision');
    }
    return res.json();
  },

  async archiveRequest(id: string, archived: boolean, actorName: string, actorRole: string): Promise<void> {
    const res = await fetch(`${API_BASE}/requests/${id}/archive`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ archived, actorName, actorRole })
    });
    if (!res.ok) throw new Error(`Failed to archive request (Status: ${res.status})`);
  },

  async scanRequestQR(qrPayload: string, actorName: string, actorRole: string): Promise<{ success: boolean; action: 'checkin' | 'release'; request: VisitorRequest }> {
    const res = await fetch(`${API_BASE}/requests/scan-qr`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ qrPayload, actorName, actorRole })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to verify QR permit');
    }
    return res.json();
  },

  async deleteRequest(id: string, actorName: string, actorRole: string): Promise<void> {
    const res = await fetch(`${API_BASE}/requests/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
      body: JSON.stringify({ actorName, actorRole })
    });
    if (!res.ok) throw new Error(`Failed to delete request (Status: ${res.status})`);
  },

  async addRequestNote(id: string, text: string, actorName: string, actorRole: string): Promise<VisitorRequest> {
    const res = await fetch(`${API_BASE}/requests/${id}/notes`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ text, actorName, actorRole })
    });
    if (!res.ok) throw new Error(`Failed to add internal note (Status: ${res.status})`);
    return res.json();
  },

  // System
  async getAuditLogs(page = 1, limit = 500): Promise<AuditLog[]> {
    const res = await fetch(`${API_BASE}/system/audit?page=${page}&limit=${limit}`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to fetch audit logs (Status: ${res.status})`);
    const result = await res.json();
    return Array.isArray(result) ? result : (result.data || []);
  },

  async getNotifications(page = 1, limit = 500): Promise<Notification[]> {
    const res = await fetch(`${API_BASE}/system/notifications?page=${page}&limit=${limit}`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to fetch notifications (Status: ${res.status})`);
    const result = await res.json();
    return Array.isArray(result) ? result : (result.data || []);
  },

  async markNotificationsRead(ids: string[]): Promise<void> {
    const res = await fetch(`${API_BASE}/system/notifications/read`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ ids })
    });
    if (!res.ok) throw new Error(`Failed to mark notifications read (Status: ${res.status})`);
  },

  async resetSystem(actorName: string): Promise<void> {
    const res = await fetch(`${API_BASE}/system/reset`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ actorName })
    });
    if (!res.ok) throw new Error(`Failed to reset system (Status: ${res.status})`);
  },

  async exportBackup(): Promise<any> {
    const res = await fetch(`${API_BASE}/system/backup-export`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`Failed to export backup (Status: ${res.status})`);
    return res.json();
  },

  async importBackup(backupData: any): Promise<void> {
    const res = await fetch(`${API_BASE}/system/backup-import`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ backupData })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to import backup');
    }
  },

  // Helper to remove session on logout
  logout() {
    localStorage.removeItem('gov_parking_token');
  }
};
