import { getDatabase } from '../db/schema';

const DEFAULT_BASE_URL = 'https://lechero360.example.com'; // Will be configured

interface ApiClientConfig {
  baseUrl: string;
  timeout: number;
}

interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  result?: T;
}

class ApiClient {
  private config: ApiClientConfig = {
    baseUrl: DEFAULT_BASE_URL,
    timeout: 30000,
  };

  setBaseUrl(url: string): void {
    this.config.baseUrl = url;
  }

  private async getAuthToken(): Promise<string | null> {
    try {
      const db = await getDatabase();
      const session = await db.getFirstAsync<{ token: string }>(
        'SELECT token FROM user_session WHERE id = 1'
      );
      return session?.token || null;
    } catch {
      return null;
    }
  }

  private async request<T>(
    method: string,
    endpoint: string,
    data?: any
  ): Promise<ApiResponse<T>> {
    const token = await this.getAuthToken();
    const url = `${this.config.baseUrl}${endpoint}`;

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: data ? JSON.stringify(data) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.message || `HTTP error ${response.status}`);
      }

      return json;
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new Error('Request timeout');
        }
        throw error;
      }
      
      throw new Error('Unknown error occurred');
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>('GET', endpoint);
  }

  async post<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>('POST', endpoint, data);
  }

  async put<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>('PUT', endpoint, data);
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', endpoint);
  }

  async login(email: string, password: string): Promise<{
    success: boolean;
    user?: { id: string; name: string; email: string; milkmaid_id?: string };
    token?: string;
    message?: string;
  }> {
    try {
      const response = await this.post<{
        user: { id: string; name: string; email: string; milkmaid_id?: string };
        token: string;
      }>('/api/v1/kapso/login', { email, password });

      if (response.success && response.result) {
        // Save session to database
        const db = await getDatabase();
        const now = new Date().toISOString();
        
        await db.runAsync(
          `INSERT OR REPLACE INTO user_session (id, user_id, name, email, token, milkmaid_id, created_at, updated_at)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
          [
            response.result.user.id,
            response.result.user.name,
            response.result.user.email,
            response.result.token,
            response.result.user.milkmaid_id || null,
            now,
            now,
          ]
        );

        return {
          success: true,
          user: response.result.user,
          token: response.result.token,
        };
      }

      return { success: false, message: response.message || 'Login failed' };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Login failed',
      };
    }
  }

  async logout(): Promise<void> {
    try {
      await this.post('/api/v1/kapso/logout');
    } catch {
      // Ignore logout errors
    }

    // Clear local session
    const db = await getDatabase();
    await db.runAsync('DELETE FROM user_session WHERE id = 1');
  }

  async getCurrentUser(): Promise<{
    id: string;
    name: string;
    email: string;
    token?: string;
    milkmaid_id?: string;
  } | null> {
    try {
      const db = await getDatabase();
      const session = await db.getFirstAsync<{
        user_id: string;
        name: string;
        email: string;
        token: string;
        milkmaid_id: string;
      }>('SELECT * FROM user_session WHERE id = 1');

      if (session) {
        return {
          id: session.user_id,
          name: session.name,
          email: session.email,
          token: session.token,
          milkmaid_id: session.milkmaid_id,
        };
      }

      return null;
    } catch {
      return null;
    }
  }
}

export const apiClient = new ApiClient();
