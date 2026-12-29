import { Platform } from 'react-native';
import { apiUrl } from '../../../../app.json';
import {
  Opportunity,
  CreateOpportunityDto,
  UpdateOpportunityDto,
  ApplicationStatus,
  PaginatedResponse,
  ListOpportunitiesQuery,
  ApiResponse,
  ApiError,
  ImportResponseDto,
  CreateTextImportDto,
  CreateUrlImportDto,
  ListImportsQuery,
  AuthProviders,
  AuthSession,
  ConfirmExtractionDto,
  ConfirmExtractionResponseDto,
  EmailCredentialsDto,
  ExtractionResponseDto,
  PasswordResetConfirmDto,
  SocialExchangeDto,
  SocialProvider,
} from '@applyalert/contracts';

export interface ApiClientConfig {
  baseUrl?: string;
  token?: string;
  fetchFn?: typeof fetch;
}

export class ApiClientError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly details?: Record<string, unknown>;
  readonly requestId?: string;

  constructor(
    code: string,
    message: string,
    status?: number,
    details?: Record<string, unknown>,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.requestId = requestId;
    Object.setPrototypeOf(this, ApiClientError.prototype);
  }
}

export function getDefaultBaseUrl(): string {
  // The Android release build refuses to run without apiUrl
  if (!__DEV__) {
    return `${apiUrl.replace(/\/+$/, '')}/api/v1`;
  }
  // Android emulator requires 10.0.2.2 to reach host machine localhost
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000/api/v1';
  }
  return 'http://localhost:3000/api/v1';
}

export class ApiClient {
  private readonly baseUrl: string;
  private token: string | null;
  /** Called when the server rejects the current session. */
  onUnauthorized: (() => void) | null = null;
  private readonly fetch: typeof fetch;

  constructor(config: ApiClientConfig = {}) {
    this.baseUrl = (config.baseUrl || getDefaultBaseUrl()).replace(/\/+$/, '');
    this.token = config.token ?? null;
    this.fetch = config.fetchFn || fetch.bind(globalThis);
  }

  setToken(token: string | null): void {
    this.token = token;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers = new Headers(options.headers);

    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (!headers.has('Content-Type') && options.body && !isFormData) {
      headers.set('Content-Type', 'application/json');
    }
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    const token = this.token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await this.fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 204) {
      return undefined as unknown as T;
    }

    let json: ApiResponse<T>;
    try {
      json = (await response.json()) as ApiResponse<T>;
    } catch {
      throw new ApiClientError(
        'HTTP_ERROR',
        `Request failed with HTTP status ${response.status}`,
        response.status,
      );
    }

    if (!response.ok || !json.success) {
      const err = json?.error as ApiError | undefined;
      // Compare tokens: a slow request from an old session must not end a new one
      if (err?.code === 'UNAUTHORIZED' && token && token === this.token) {
        this.onUnauthorized?.();
      }
      throw new ApiClientError(
        err?.code || 'API_ERROR',
        err?.message || `Request failed with HTTP status ${response.status}`,
        response.status,
        err?.details,
        err?.requestId,
      );
    }

    return json.data;
  }

  // ─── Auth ──────────────────────────────────────────────────────

  async register(dto: EmailCredentialsDto): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/register', { method: 'POST', body: JSON.stringify(dto) });
  }

  async login(dto: EmailCredentialsDto): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/login', { method: 'POST', body: JSON.stringify(dto) });
  }

  async logout(): Promise<void> {
    return this.request<void>('/auth/logout', { method: 'POST' });
  }

  async requestPasswordReset(email: string): Promise<void> {
    return this.request<void>('/auth/password-reset/request', { method: 'POST', body: JSON.stringify({ email }) });
  }

  async confirmPasswordReset(dto: PasswordResetConfirmDto): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/password-reset/confirm', { method: 'POST', body: JSON.stringify(dto) });
  }

  async deleteAccount(password?: string): Promise<void> {
    return this.request<void>('/auth/delete-account', { method: 'POST', body: JSON.stringify({ password }) });
  }

  async getAuthProviders(): Promise<AuthProviders> {
    return this.request<AuthProviders>('/auth/providers');
  }

  socialStartUrl(provider: SocialProvider, challenge: string): string {
    return `${this.baseUrl}/auth/${provider}/start?challenge=${challenge}`;
  }

  async exchangeSocialCode(dto: SocialExchangeDto): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/social/exchange', { method: 'POST', body: JSON.stringify(dto) });
  }

  // ─── Opportunities ─────────────────────────────────────────────

  async createOpportunity(dto: CreateOpportunityDto): Promise<Opportunity> {
    return this.request<Opportunity>('/opportunities', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async listOpportunities(query: ListOpportunitiesQuery = {}): Promise<PaginatedResponse<Opportunity>> {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.archived !== undefined) params.set('archived', String(query.archived));
    if (query.search) params.set('search', query.search);
    if (query.sort) params.set('sort', query.sort);
    if (query.limit) params.set('limit', String(query.limit));
    if (query.cursor) params.set('cursor', query.cursor);

    const queryString = params.toString();
    const path = `/opportunities${queryString ? `?${queryString}` : ''}`;
    return this.request<PaginatedResponse<Opportunity>>(path, {
      method: 'GET',
    });
  }

  async getOpportunity(id: string): Promise<Opportunity> {
    return this.request<Opportunity>(`/opportunities/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  }

  async updateOpportunity(id: string, dto: UpdateOpportunityDto): Promise<Opportunity> {
    return this.request<Opportunity>(`/opportunities/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  }

  async updateStatus(id: string, status: ApplicationStatus): Promise<Opportunity> {
    return this.request<Opportunity>(`/opportunities/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async archiveOpportunity(id: string): Promise<Opportunity> {
    return this.request<Opportunity>(`/opportunities/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
    });
  }

  async restoreOpportunity(id: string): Promise<Opportunity> {
    return this.request<Opportunity>(`/opportunities/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
    });
  }

  async deleteOpportunity(id: string): Promise<void> {
    return this.request<void>(`/opportunities/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ─── Imports ───────────────────────────────────────────────────

  async createTextImport(dto: CreateTextImportDto): Promise<ImportResponseDto> {
    return this.request<ImportResponseDto>('/imports/text', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async createUrlImport(dto: CreateUrlImportDto): Promise<ImportResponseDto> {
    return this.request<ImportResponseDto>('/imports/url', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async createFileImport(formData: FormData): Promise<ImportResponseDto> {
    return this.request<ImportResponseDto>('/imports/file', {
      method: 'POST',
      body: formData,
    });
  }

  async getImport(id: string): Promise<ImportResponseDto> {
    return this.request<ImportResponseDto>(`/imports/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  }

  async listImports(
    query: ListImportsQuery = {},
  ): Promise<{ items: ImportResponseDto[]; nextCursor: string | null }> {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.limit) params.set('limit', String(query.limit));
    if (query.cursor) params.set('cursor', query.cursor);

    const queryString = params.toString();
    const path = `/imports${queryString ? `?${queryString}` : ''}`;
    return this.request<{ items: ImportResponseDto[]; nextCursor: string | null }>(path, {
      method: 'GET',
    });
  }

  async cancelImport(id: string): Promise<ImportResponseDto> {
    return this.request<ImportResponseDto>(`/imports/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    });
  }

  // ─── Extractions ───────────────────────────────────────────────

  async triggerExtraction(importId: string): Promise<{ id: string; status: string }> {
    return this.request<{ id: string; status: string }>(`/imports/${encodeURIComponent(importId)}/extract`, {
      method: 'POST',
    });
  }

  async getExtraction(id: string): Promise<ExtractionResponseDto> {
    return this.request<ExtractionResponseDto>(`/extractions/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  }

  async confirmExtraction(id: string, dto: ConfirmExtractionDto): Promise<ConfirmExtractionResponseDto> {
    return this.request<ConfirmExtractionResponseDto>(`/extractions/${encodeURIComponent(id)}/confirm`, {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }
}

export const defaultApiClient = new ApiClient();

