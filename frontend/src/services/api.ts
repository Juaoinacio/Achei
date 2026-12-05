import { CampusBlock, Category, Claim, Course, FeedResponse, Hint, Item, ItemStatus, UserSummary } from '../types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333/api/v1';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function getHeaders(customHeaders: Record<string, string> = {}): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...customHeaders,
  };

  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('achei_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
}

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  try {
    const response = await fetch(url, {
      ...options,
      headers: getHeaders(options.headers as Record<string, string>),
    });

    if (!response.ok) {
      let errorMessage = `Erro HTTP: ${response.status}`;
      let errorCode: string | undefined;
      try {
        const errorData = await response.json();
        if (errorData.message) errorMessage = errorData.message;
        if (typeof errorData.code === 'string') errorCode = errorData.code;
        if (errorData.errors && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
          const details = errorData.errors
            .map((e: { field?: string; message: string }) => `${e.field ? `${e.field}: ` : ''}${e.message}`)
            .join(', ');
          errorMessage = `${errorData.message} (${details})`;
        }
      } catch {
        // Ignore JSON parse error on non-JSON response
      }

      if (response.status === 401 && typeof window !== 'undefined') {
        clearAuthSession();
      }

      throw new ApiError(errorMessage, response.status, errorCode);
    }

    return await response.json();
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      if (err.status >= 500) {
        console.error(`[API Fetch Error] ${url}:`, err.message);
      }
      throw err;
    }
    const error = err as Error;
    if (error.message !== 'Token de autenticação não fornecido.') {
      console.error(`[API Fetch Error] ${url}:`, error.message || error);
    }
    throw new Error(error.message || 'Falha na conexão com a API da Unochapecó.');
  }
}

// ==========================================
// SERVIÇOS DE FEED E ITENS
// ==========================================

export interface GetItemsFilters {
  type?: 'LOST' | 'FOUND';
  blockId?: string;
  categoryId?: string;
  categorySlug?: string;
  q?: string;
  isCustody?: boolean;
  hasReward?: boolean;
  status?: ItemStatus | 'ALL';
  page?: number;
  limit?: number;
  view?: 'compact';
  cursor?: string;
}

export async function getFeedItems(filters: GetItemsFilters = {}): Promise<FeedResponse> {
  const params = new URLSearchParams();

  if (filters.type) params.append('type', filters.type);
  if (filters.blockId && filters.blockId !== 'all') params.append('blockId', filters.blockId);
  if (filters.categoryId && filters.categoryId !== 'all') params.append('categoryId', filters.categoryId);
  if (filters.categorySlug) params.append('categorySlug', filters.categorySlug);
  if (filters.q) params.append('q', filters.q);
  if (filters.isCustody !== undefined) params.append('isCustody', String(filters.isCustody));
  if (filters.hasReward !== undefined) params.append('hasReward', String(filters.hasReward));
  if (filters.status) params.append('status', filters.status);
  if (filters.page) params.append('page', String(filters.page));
  if (filters.limit) params.append('limit', String(filters.limit));
  if (filters.view) params.append('view', filters.view);
  if (filters.cursor) params.append('cursor', filters.cursor);

  const qs = params.toString();
  return fetchApi<FeedResponse>(`/items${qs ? `?${qs}` : ''}`);
}

export async function getItemById(id: string): Promise<Item> {
  return fetchApi<Item>(`/items/${id}`);
}

export interface CreateItemDto {
  title: string;
  description: string;
  type: 'LOST' | 'FOUND';
  categoryId: string;
  blockId: string;
  specificLocation?: string;
  photoUrl?: string;
  hasReward?: boolean;
  isUnderStaffCustody?: boolean;
  custodyLocation?: string;
}

export async function createItem(data: CreateItemDto): Promise<{ message: string; item: Item }> {
  return fetchApi<{ message: string; item: Item }>('/items', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export interface UpdateItemDto {
  title?: string;
  description?: string;
  categoryId?: string;
  blockId?: string;
  specificLocation?: string;
  photoUrl?: string;
  hasReward?: boolean;
  isUnderStaffCustody?: boolean;
  custodyLocation?: string;
  status?: ItemStatus;
}

export async function updateItem(id: string, data: UpdateItemDto): Promise<{ message: string; item: Item }> {
  return fetchApi<{ message: string; item: Item }>(`/items/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteItem(id: string): Promise<{ message: string }> {
  return fetchApi<{ message: string }>(`/items/${id}`, {
    method: 'DELETE',
  });
}

export async function markItemAsReturned(id: string): Promise<{ message: string; item: Item }> {
  return fetchApi<{ message: string; item: Item }>(`/items/${id}/return`, {
    method: 'PATCH',
  });
}

export async function toggleItemLike(itemId: string): Promise<{ liked: boolean; totalLikes: number }> {
  return fetchApi<{ liked: boolean; totalLikes: number }>(`/items/${itemId}/like`, {
    method: 'POST',
  });
}

export async function toggleItemSave(itemId: string): Promise<{ saved: boolean }> {
  return fetchApi<{ saved: boolean }>(`/items/${itemId}/save`, {
    method: 'POST',
  });
}

// ==========================================
// REFERÊNCIAS (BLOCOS E CATEGORIAS)
// ==========================================

export async function getCampusBlocks(): Promise<CampusBlock[]> {
  return fetchApi<CampusBlock[]>('/blocks');
}

export async function createCampusBlock(data: {
  name: string;
  description?: string | null;
  campus?: string;
}): Promise<{ message: string; block: CampusBlock }> {
  return fetchApi<{ message: string; block: CampusBlock }>('/blocks', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCampusBlock(
  id: string,
  data: { name?: string; description?: string | null; campus?: string }
): Promise<{ message: string; block: CampusBlock }> {
  return fetchApi<{ message: string; block: CampusBlock }>(`/blocks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteCampusBlock(id: string): Promise<{ message: string }> {
  return fetchApi<{ message: string }>(`/blocks/${id}`, {
    method: 'DELETE',
  });
}

export async function getCategories(): Promise<Category[]> {
  return fetchApi<Category[]>('/categories');
}

export async function createCategory(data: {
  name: string;
  iconName?: string;
}): Promise<{ message: string; category: Category }> {
  return fetchApi<{ message: string; category: Category }>('/categories', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCategory(
  id: string,
  data: { name?: string; iconName?: string }
): Promise<{ message: string; category: Category }> {
  return fetchApi<{ message: string; category: Category }>(`/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteCategory(id: string): Promise<{ message: string }> {
  return fetchApi<{ message: string }>(`/categories/${id}`, {
    method: 'DELETE',
  });
}

export async function getCourses(): Promise<Course[]> {
  return fetchApi<Course[]>('/courses');
}

// ==========================================
// PISTAS E REIVINDICAÇÕES (CLAIMS & PIN)
// ==========================================

export async function submitHint(itemId: string, content: string): Promise<{ message?: string; hint?: Hint }> {
  return fetchApi<{ message?: string; hint?: Hint }>(`/items/${itemId}/hints`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function getItemHints(itemId: string): Promise<Hint[]> {
  return fetchApi<Hint[]>(`/items/${itemId}/hints`);
}

export async function markHintHelpful(hintId: string): Promise<unknown> {
  return fetchApi(`/hints/${hintId}/helpful`, {
    method: 'PATCH',
  });
}

export async function deleteHint(hintId: string): Promise<unknown> {
  return fetchApi(`/hints/${hintId}`, {
    method: 'DELETE',
  });
}

export async function submitClaim(itemId: string, secretDetails: string): Promise<unknown> {
  return fetchApi(`/items/${itemId}/claims`, {
    method: 'POST',
    body: JSON.stringify({ secretDetails }),
  });
}

export async function getItemClaims(itemId: string): Promise<Claim[]> {
  return fetchApi<Claim[]>(`/items/${itemId}/claims`);
}

export interface ReviewClaimResponse {
  message: string;
  claim: Claim;
  pin?: string;
}

export async function reviewClaim(
  claimId: string,
  status: 'APPROVED' | 'REJECTED'
): Promise<ReviewClaimResponse> {
  return fetchApi<ReviewClaimResponse>(`/claims/${claimId}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function confirmPinDelivery(claimId: string, code: string): Promise<unknown> {
  return fetchApi(`/claims/${claimId}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

// ==========================================
// AUTENTICAÇÃO E SESSÃO
// ==========================================

export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterDto {
  name: string;
  email: string;
  password: string;
  academicCourse?: string;
}

export interface AuthResponse {
  token: string;
  user: UserSummary;
}

export async function loginUser(data: LoginDto): Promise<AuthResponse> {
  return fetchApi<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function registerUser(data: RegisterDto): Promise<AuthResponse> {
  return fetchApi<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function saveAuthSession(token: string, user: UserSummary): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('achei_token', token);
    localStorage.setItem('achei_user', JSON.stringify(user));
    const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `achei_token=${token}; path=/; max-age=604800; SameSite=Lax${secureAttr}`;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    if (getAuthToken()) {
      await fetchApi('/auth/logout', { method: 'POST' });
    }
  } catch (e) {
    console.warn('Erro ao invalidar sessão no servidor:', e);
  } finally {
    clearAuthSession();
  }
}

export function clearAuthSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('achei_token');
    localStorage.removeItem('achei_user');
    const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `achei_token=; path=/; max-age=0; SameSite=Lax${secureAttr}`;
  }
}

export function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('achei_token');
  }
  return null;
}

export function isAuthenticated(): boolean {
  return !!getAuthToken();
}

export function getCurrentUser(): UserSummary | null {
  if (typeof window !== 'undefined') {
    const userStr = localStorage.getItem('achei_user');
    if (userStr) {
      try {
        return JSON.parse(userStr) as UserSummary;
      } catch {
        return null;
      }
    }
  }
  return null;
}

// ==========================================
// PERFIL DO USUÁRIO & ITENS PESSOAIS
// ==========================================

export async function getMyProfile(): Promise<UserSummary | null> {
  if (!getAuthToken()) return null;
  return fetchApi<UserSummary>('/users/me');
}

export interface UpdateProfileDto {
  name?: string;
  academicCourse?: string | null;
  academicPeriod?: number | null;
  workLocation?: string | null;
  avatarUrl?: string | null;
  banerUrl?: string | null;
  bannerUrl?: string | null;
  frequentedBlockIds?: string[];
}

export async function updateMyProfile(data: UpdateProfileDto): Promise<UserSummary> {
  const res = await fetchApi<{ user?: UserSummary } & UserSummary>('/users/me', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  const updatedUser = res?.user || res;
  if (typeof window !== 'undefined' && updatedUser) {
    const existing = getCurrentUser() || {};
    localStorage.setItem('achei_user', JSON.stringify({ ...existing, ...updatedUser }));
  }
  return updatedUser;
}

export async function getMyItems(): Promise<Item[]> {
  if (!getAuthToken()) return [];
  return fetchApi<Item[]>('/users/me/items');
}

export async function getMySavedItems(): Promise<Item[]> {
  if (!getAuthToken()) return [];
  return fetchApi<Item[]>('/users/me/saved');
}

export interface UserNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  referenceId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: UserNotification[];
  unreadCount: number;
}

export async function getMyNotifications(): Promise<NotificationsResponse> {
  if (!getAuthToken()) return { notifications: [], unreadCount: 0 };
  return fetchApi<NotificationsResponse>('/users/me/notifications');
}

export async function markNotificationsAsRead(id?: string): Promise<{ message: string }> {
  return fetchApi<{ message: string }>('/users/me/notifications/read', {
    method: 'PATCH',
    body: JSON.stringify(id ? { id } : {}),
  });
}

// ==========================================
// RANKING E BADGES
// ==========================================

export interface LeaderboardQueryParams {
  period?: 'month' | 'semester' | 'all';
  category?: 'returned' | 'found' | 'lost';
  limit?: number;
}

export async function getLeaderboard(params?: LeaderboardQueryParams): Promise<unknown> {
  const qs = new URLSearchParams();
  if (params?.period) qs.set('period', params.period);
  if (params?.category) qs.set('category', params.category);
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return fetchApi<unknown>(query ? `/rankings?${query}` : '/rankings');
}

export async function getBadgesList(): Promise<unknown> {
  return fetchApi<unknown>('/badges');
}

// ==========================================
// PAINEL ADMINISTRATIVO & PORTARIA
// ==========================================

export interface AdminStats {
  activeItems: number;
  custodyItems: number;
  returnedItems: number;
  pendingClaims: number;
  approvedClaims: number;
  totalUsers: number;
  staffCount: number;
  totalBlocks: number;
  totalCategories: number;
}

export interface AdminUserItem extends UserSummary {
  createdAt?: string;
  _count?: {
    items: number;
    claims: number;
  };
}

export async function getAdminStats(): Promise<AdminStats> {
  return fetchApi<AdminStats>('/admin/stats');
}

export async function getAdminUsers(params?: {
  q?: string;
  role?: 'ALL' | 'STUDENT' | 'STAFF_PORTARIA' | 'ADMIN';
}): Promise<AdminUserItem[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.append('q', params.q);
  if (params?.role && params.role !== 'ALL') qs.append('role', params.role);
  const query = qs.toString();
  return fetchApi<AdminUserItem[]>(`/admin/users${query ? `?${query}` : ''}`);
}

export async function createStaffMember(data: {
  name: string;
  email: string;
  password: string;
  role: 'STAFF_PORTARIA' | 'ADMIN';
  academicCourse?: string;
  workLocation?: string | null;
}): Promise<{ message: string; user: AdminUserItem }> {
  return fetchApi<{ message: string; user: AdminUserItem }>('/admin/staff', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateAdminUserRole(
  id: string,
  data: { role: 'STUDENT' | 'STAFF_PORTARIA' | 'ADMIN'; workLocation?: string | null }
): Promise<{ message: string; user: AdminUserItem }> {
  return fetchApi<{ message: string; user: AdminUserItem }>(`/admin/users/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// ==========================================
// UPLOAD DE IMAGENS (CLOUDINARY)
// ==========================================

export interface UploadImageResponse {
  url: string;
  publicId: string;
  thumbnailUrl?: string;
  optimizedUrl?: string;
  format?: string;
  width?: number;
  height?: number;
}

export async function uploadImageToCloudinary(
  file: File,
  folder: 'items' | 'users' | 'banners' | 'brands' = 'items'
): Promise<UploadImageResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  const headers: Record<string, string> = {};
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}/upload`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    let errorMessage = 'Falha no upload da imagem para o Cloudinary.';
    let errorCode: string | undefined;
    try {
      const errorData = await response.json();
      if (errorData.message) errorMessage = errorData.message;
      if (typeof errorData.code === 'string') errorCode = errorData.code;
    } catch {
      // Ignora erro de parse
    }

    if (response.status === 401) {
      if (typeof window !== 'undefined') {
        clearAuthSession();
      }
      throw new ApiError(
        errorMessage !== 'Falha no upload da imagem para o Cloudinary.'
          ? errorMessage
          : 'Sua sessão expirou. Faça login novamente para enviar imagens.',
        401,
        errorCode || 'UNAUTHORIZED'
      );
    }

    if (response.status === 429) {
      throw new ApiError(
        errorMessage !== 'Falha no upload da imagem para o Cloudinary.'
          ? errorMessage
          : 'Muitos uploads em sequência. Aguarde alguns instantes e tente novamente.',
        429,
        errorCode || 'RATE_LIMIT_EXCEEDED'
      );
    }

    throw new ApiError(errorMessage, response.status, errorCode);
  }

  return await response.json();
}
