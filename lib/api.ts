const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:5000/api/v1'

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '')

export function resolveBackendAssetUrl(assetPath?: string | null): string | null {
  if (!assetPath) return null
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://')) {
    return assetPath
  }
  return `${API_ORIGIN}${assetPath.startsWith('/') ? assetPath : `/${assetPath}`}`
}

const CSRF_STORAGE_KEY = 'sy_csrf_token_cache'
let inMemoryCsrfToken: string | null = null

function getCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${name}=`
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

function getCsrfToken(): string | null {
  const fromCookie = getCookieValue('sy_csrf_token')
  if (fromCookie) return fromCookie
  if (inMemoryCsrfToken) return inMemoryCsrfToken
  if (typeof window !== 'undefined') {
    try {
      return window.sessionStorage.getItem(CSRF_STORAGE_KEY)
    } catch {
      return null
    }
  }
  return null
}

function setCachedCsrfToken(token: string | null) {
  inMemoryCsrfToken = token
  if (typeof window !== 'undefined') {
    try {
      if (token) {
        window.sessionStorage.setItem(CSRF_STORAGE_KEY, token)
      } else {
        window.sessionStorage.removeItem(CSRF_STORAGE_KEY)
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
}

export interface ApiSuccessResponse<T> {
  success: true
  data?: T
  message?: string
}

export interface ApiErrorResponse {
  success: false
  message: string
  details?: unknown
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse

export class ApiClientError extends Error {
  public readonly status: number
  public readonly details?: unknown

  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.details = details
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const AUTH_NO_REFRESH_PATHS = new Set([
  '/auth/refresh',
  '/auth/logout',
  '/auth/staff/login',
  '/auth/customer/otp/request',
  '/auth/customer/otp/verify',
])

let refreshInFlight: Promise<boolean> | null = null
let csrfInitInFlight: Promise<string | null> | null = null

export async function initCsrfToken(forceRefresh = false): Promise<string | null> {
  if (typeof window === 'undefined') return null
  if (!forceRefresh) {
    const existing = getCsrfToken()
    if (existing) return existing
  }
  if (csrfInitInFlight) return csrfInitInFlight

  csrfInitInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
        method: 'GET',
        credentials: 'include',
      })
      if (!res.ok) return null
      const data = (await res.json().catch(() => null)) as { csrfToken?: string } | null
      if (data?.csrfToken) {
        setCachedCsrfToken(data.csrfToken)
        return data.csrfToken
      }
      return getCookieValue('sy_csrf_token')
    } catch {
      return null
    } finally {
      csrfInitInFlight = null
    }
  })()

  return csrfInitInFlight
}

async function tryRefreshAccessToken(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    try {
      const csrfToken = await initCsrfToken()
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
      })
      console.info(`[AUTH] /auth/refresh response status=${res.status}`)
      if (!res.ok) {
        setCachedCsrfToken(null)
        return false
      }
      const data = (await res.json().catch(() => null)) as { csrfToken?: string } | null
      if (data?.csrfToken) {
        setCachedCsrfToken(data.csrfToken)
      }
      return true
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  _retried = false,
): Promise<T> {
  const { body, headers, method = 'GET', ...rest } = options
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `${API_BASE_URL}${normalizedPath}`
  const upperMethod = method.toUpperCase()
  const isMutating = !SAFE_METHODS.has(upperMethod)
  const csrfToken = isMutating ? await initCsrfToken() : null

  let response: Response
  try {
    response = await fetch(url, {
      ...rest,
      method: upperMethod,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new ApiClientError(
      'Unable to connect to the server. Please check your internet connection or try again in a moment.',
      0,
    )
  }

  if (
    response.status === 401 &&
    !_retried &&
    !AUTH_NO_REFRESH_PATHS.has(normalizedPath)
  ) {
    const refreshed = await tryRefreshAccessToken()
    if (refreshed) {
      return apiRequest<T>(path, options, true)
    }
  }

  if (response.status === 403 && isMutating && !_retried) {
    const peek = (await response.clone().json().catch(() => null)) as { message?: string } | null
    if (peek?.message?.toLowerCase().includes('csrf')) {
      const freshCsrf = await initCsrfToken(true)
      if (freshCsrf) {
        return apiRequest<T>(path, options, true)
      }
    }
  }

  const payload = (await response.json().catch(() => null)) as
    | (Record<string, unknown> & { message?: string; details?: unknown; csrfToken?: string })
    | null

  if (!response.ok) {
    throw new ApiClientError(
      payload?.message || `Request failed with status ${response.status}`,
      response.status,
      payload?.details,
    )
  }

  if (payload && typeof payload.csrfToken === 'string' && payload.csrfToken) {
    setCachedCsrfToken(payload.csrfToken)
  }
  if (normalizedPath === '/auth/logout') {
    setCachedCsrfToken(null)
  }

  return payload as T
}

export type UserRole = 'SUPER_ADMIN' | 'ADVISOR' | 'CUSTOMER'

export type ApplicationStatus =
  | 'NEW'
  | 'CONTACT_PENDING'
  | 'CONTACTED'
  | 'DOCUMENTS_PENDING'
  | 'DOCUMENTS_RECEIVED'
  | 'IN_PROGRESS'
  | 'SUBMITTED_TO_PARTNER'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'

export interface CustomerProfileData {
  id: string
  city: string | null
  state: string | null
  occupation: string | null
  preferredContactTime: string | null
  profilePhotoUrl: string | null
  updatedAt?: string
}

export interface AuthUser {
  id: string
  fullName: string
  email: string | null
  mobile: string
  role: UserRole
  isActive: boolean
  createdAt?: string
  customerProfile: CustomerProfileData | null
  advisorProfile?: Record<string, unknown> | null
}

export interface CustomerApplicationSummary {
  id: string
  referenceId: string
  currentStatus: ApplicationStatus
  preferredContactTime: string | null
  createdAt: string
  updatedAt: string
  service: {
    id: string
    name: string
    slug: string
    category: { name: string }
  }
}

export interface CustomerApplicationDetail extends CustomerApplicationSummary {
  additionalMessage: string | null
  submittedFormData: Record<string, unknown>
  checklistSnapshot:
    | Array<{
        documentName: string
        description?: string | null
        isRequired?: boolean
      }>
    | {
        version?: number
        items?: Array<{
          documentName: string
          description?: string | null
          isRequired?: boolean
        }>
      }
  service: {
    id: string
    name: string
    slug: string
    shortDescription: string
    category: { name: string }
  }
  statusHistory: Array<{
    id: string
    fromStatus: ApplicationStatus | null
    toStatus: ApplicationStatus
    remarks: string | null
    createdAt: string
  }>
}

export interface CustomerNotificationItem {
  id: string
  type: 'NEW_APPLICATION' | 'APPLICATION_ASSIGNED' | 'FOLLOW_UP_REMINDER' | 'STATUS_CHANGED' | 'SYSTEM'
  title: string
  message: string
  isRead: boolean
  readAt: string | null
  createdAt: string
}

export interface HealthCheckResponse {
  success: boolean
  message: string
  database: 'connected' | 'disconnected'
}

export function checkApiHealth() {
  return apiRequest<HealthCheckResponse>('/health', { method: 'GET' })
}

export function requestCustomerOtp(mobile: string) {
  return apiRequest<{
    success: boolean
    message: string
    expiresInMinutes: number
    otpDeliveryMode?: 'provider' | 'test'
    testOtp?: string
    developmentOtp?: string
  }>('/auth/customer/otp/request', { method: 'POST', body: { mobile } })
}

export function verifyCustomerOtp(payload: {
  mobile: string
  otp: string
  fullName?: string
  email?: string
}) {
  return apiRequest<{ success: boolean; message: string; user: AuthUser }>(
    '/auth/customer/otp/verify',
    { method: 'POST', body: payload },
  )
}

export function getMe() {
  return apiRequest<{ success: boolean; user: AuthUser }>('/auth/me', { method: 'GET' })
}

export function refreshSession() {
  return apiRequest<{ success: boolean; message: string; user: AuthUser }>('/auth/refresh', {
    method: 'POST',
  })
}

export function logoutUser() {
  return apiRequest<{ success: boolean; message: string }>('/auth/logout', { method: 'POST' })
}

export function getCustomerDashboard() {
  return apiRequest<{
    success: boolean
    stats: {
      totalApplications: number
      activeApplications: number
      completedApplications: number
      unreadNotifications: number
    }
    recentApplications: CustomerApplicationSummary[]
  }>('/customer/dashboard', { method: 'GET' })
}

export function getCustomerApplications() {
  return apiRequest<{ success: boolean; applications: CustomerApplicationSummary[] }>(
    '/customer/applications',
    { method: 'GET' },
  )
}

export function getCustomerApplicationDetail(id: string) {
  return apiRequest<{ success: boolean; application: CustomerApplicationDetail }>(
    `/customer/applications/${encodeURIComponent(id)}`,
    { method: 'GET' },
  )
}

export function submitCustomerApplication(payload: {
  service: string
  city?: string
  preferredContactTime?: string
  message?: string
  extraDetails?: Record<string, string>
  idempotencyKey?: string
  consent: true
}) {
  return apiRequest<{
    success: boolean
    message: string
    referenceId: string
    application: {
      id: string
      referenceId: string
      currentStatus: ApplicationStatus
      createdAt: string
    }
  }>('/customer/applications', { method: 'POST', body: payload })
}

export function getCustomerNotifications() {
  return apiRequest<{
    success: boolean
    unreadCount: number
    notifications: CustomerNotificationItem[]
  }>('/customer/notifications', { method: 'GET' })
}

export function markNotificationRead(id: string) {
  return apiRequest<{ success: boolean }>(`/customer/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  })
}

export function markAllNotificationsRead() {
  return apiRequest<{ success: boolean }>('/customer/notifications/read-all', {
    method: 'PATCH',
  })
}

export function getCustomerProfile() {
  return apiRequest<{ success: boolean; profile: AuthUser }>('/customer/profile', {
    method: 'GET',
  })
}

export function updateCustomerProfile(payload: {
  fullName: string
  email?: string | null
  city?: string | null
  state?: string | null
  occupation?: string | null
  preferredContactTime?: string | null
}) {
  return apiRequest<{ success: boolean; message: string; profile: AuthUser }>(
    '/customer/profile',
    { method: 'PATCH', body: payload },
  )
}

export function uploadCustomerProfilePhoto(payload: { mimeType: string; dataBase64: string }) {
  return apiRequest<{ success: boolean; message: string; profilePhotoUrl: string }>(
    '/customer/profile/photo',
    { method: 'POST', body: payload },
  )
}

export function removeCustomerProfilePhoto() {
  return apiRequest<{ success: boolean; message: string }>('/customer/profile/photo', {
    method: 'DELETE',
  })
}

export function staffLogin(payload: { email: string; password: string }) {
  return apiRequest<{ success: boolean; message: string; user: AuthUser }>('/auth/staff/login', {
    method: 'POST',
    body: payload,
  })
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface AdminDashboardStats {
  totalApplications: number
  newApplications: number
  pendingCallbacks: number
  contactedCustomers: number
  documentsPending: number
  inProgress: number
  completed: number
  unreadNotifications: number
  pendingFollowUps: number
}

export interface StaffApplicationRow {
  id: string
  referenceId: string
  currentStatus: ApplicationStatus
  preferredContactTime?: string | null
  createdAt: string
  updatedAt?: string
  customer: {
    id?: string
    user: { fullName: string; mobile: string; email?: string | null }
  }
  service: {
    id?: string
    name: string
    category: { name: string }
  }
  assignments?: Array<{ advisor: { id: string; fullName: string } }>
}

export interface AdminCustomerRow {
  id: string
  fullName: string
  email: string | null
  mobile: string
  isActive: boolean
  createdAt: string
  customerProfile: {
    id: string
    city: string | null
    state: string | null
    _count: { applications: number }
    applications: Array<{
      updatedAt: string
      currentStatus: ApplicationStatus
      referenceId: string
    }>
  } | null
}

export interface AdminAdvisorRow {
  id: string
  fullName: string
  email: string | null
  mobile: string
  isActive: boolean
  createdAt: string
  advisorProfile: {
    id: string
    employeeCode: string | null
    designation: string | null
    department: string | null
    isAvailable: boolean
    servicePermissions: Array<{ service: { id: string; name: string } }>
  } | null
  _count: { advisorAssignments: number }
}

export interface AdminServiceOption {
  id: string
  categoryId?: string
  name: string
  slug: string
  shortDescription?: string
  detailedDescription?: string | null
  icon?: string | null
  displayOrder?: number
  isActive: boolean
  category: { id: string; name: string; slug?: string }
  _count?: { checklists: number; applications: number }
}

export interface PublicChecklistItem {
  id: string
  documentName: string
  description: string | null
  isRequired: boolean
  displayOrder: number
}

export interface PublicServiceItem {
  id: string
  name: string
  slug: string
  shortDescription: string
  detailedDescription: string | null
  icon: string | null
  displayOrder: number
  category: { id: string; name: string; slug: string }
  checklists: PublicChecklistItem[]
}

export interface PublicCategoryItem {
  id: string
  name: string
  slug: string
  description: string | null
  displayOrder: number
  services: Array<Omit<PublicServiceItem, 'category'>>
}

export interface AdminCategoryRow {
  id: string
  name: string
  slug: string
  description: string | null
  displayOrder: number
  isActive: boolean
  _count: { services: number }
}

export interface AdminChecklistItem {
  id: string
  serviceId: string
  documentName: string
  description: string | null
  isRequired: boolean
  displayOrder: number
  isActive: boolean
}

export function getAdminDashboard() {
  return apiRequest<{
    success: boolean
    stats: AdminDashboardStats
    recentApplications: StaffApplicationRow[]
    recentActivities: Array<{
      id: string
      fromStatus: ApplicationStatus | null
      toStatus: ApplicationStatus
      remarks: string | null
      createdAt: string
      application: { id: string; referenceId: string }
      changedBy: { fullName: string } | null
    }>
    statusDistribution: Array<{ status: ApplicationStatus; count: number }>
    categoryDistribution: Array<{ category: string; count: number }>
    upcomingFollowUps: Array<{
      id: string
      scheduledAt: string
      nextSteps: string | null
      application: {
        id: string
        referenceId: string
        customer: { user: { fullName: string } }
      }
      advisor: { fullName: string }
    }>
  }>('/admin/dashboard', { method: 'GET' })
}

export function getAdminApplications(params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  })
  const query = qs.toString()
  return apiRequest<{
    success: boolean
    applications: StaffApplicationRow[]
    filters: {
      services: Array<{ id: string; name: string }>
      advisors: Array<{ id: string; fullName: string; isActive: boolean }>
    }
    pagination: PaginationMeta
  }>(`/admin/applications${query ? `?${query}` : ''}`, { method: 'GET' })
}

export function getAdminCustomers(params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  })
  const query = qs.toString()
  return apiRequest<{
    success: boolean
    customers: AdminCustomerRow[]
    pagination: PaginationMeta
  }>(`/admin/customers${query ? `?${query}` : ''}`, { method: 'GET' })
}

export function getAdminCustomerDetail(id: string) {
  return apiRequest<{
    success: boolean
    customer: {
      id: string
      fullName: string
      email: string | null
      mobile: string
      isActive: boolean
      createdAt: string
      mobileVerifiedAt: string | null
      customerProfile: {
        id: string
        city: string | null
        state: string | null
        occupation: string | null
        preferredContactTime: string | null
        profilePhotoUrl: string | null
        applications: Array<{
          id: string
          referenceId: string
          currentStatus: ApplicationStatus
          createdAt: string
          updatedAt: string
          service: { name: string; category: { name: string } }
          assignments: Array<{ advisor: { fullName: string } }>
        }>
      } | null
    }
  }>(`/admin/customers/${encodeURIComponent(id)}`, { method: 'GET' })
}

export function getAdminAdvisors(params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  })
  const query = qs.toString()
  return apiRequest<{
    success: boolean
    advisors: AdminAdvisorRow[]
    pagination: PaginationMeta
  }>(`/admin/advisors${query ? `?${query}` : ''}`, { method: 'GET' })
}

export function getAdminServices() {
  return apiRequest<{ success: boolean; services: AdminServiceOption[] }>('/admin/services', {
    method: 'GET',
  })
}

export function createAdminAdvisor(payload: {
  fullName: string
  email: string
  mobile: string
  password: string
  employeeCode?: string
  designation?: string
  department?: string
  isActive?: boolean
  serviceIds?: string[]
}) {
  return apiRequest<{ success: boolean; message: string; advisor: AdminAdvisorRow }>(
    '/admin/advisors',
    { method: 'POST', body: payload },
  )
}

export function getAdminAdvisorDetail(id: string) {
  return apiRequest<{
    success: boolean
    advisor: {
      id: string
      fullName: string
      email: string | null
      mobile: string
      isActive: boolean
      createdAt: string
      updatedAt: string
      advisorProfile: {
        id: string
        employeeCode: string | null
        designation: string | null
        department: string | null
        isAvailable: boolean
        servicePermissions: Array<{ service: { id: string; name: string } }>
      } | null
      advisorAssignments: Array<{
        id: string
        assignedAt: string
        application: {
          id: string
          referenceId: string
          currentStatus: ApplicationStatus
          createdAt: string
          customer: { user: { fullName: string; mobile: string } }
          service: { name: string }
        }
      }>
      followUps: Array<{
        id: string
        scheduledAt: string
        status: string
        callSummary: string | null
        application: { referenceId: string }
      }>
    }
  }>(`/admin/advisors/${encodeURIComponent(id)}`, { method: 'GET' })
}

export function updateAdminAdvisor(
  id: string,
  payload: {
    fullName?: string
    email?: string
    mobile?: string
    password?: string
    employeeCode?: string | null
    designation?: string | null
    department?: string | null
    isAvailable?: boolean
  },
) {
  return apiRequest<{ success: boolean; message: string }>(`/admin/advisors/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  })
}

export function updateAdminAdvisorStatus(id: string, isActive: boolean) {
  return apiRequest<{ success: boolean; message: string; isActive: boolean }>(
    `/admin/advisors/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: { isActive } },
  )
}

export function updateAdminAdvisorServices(id: string, serviceIds: string[]) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/advisors/${encodeURIComponent(id)}/services`,
    { method: 'PUT', body: { serviceIds } },
  )
}

export function getAdvisorDashboard() {
  return apiRequest<{
    success: boolean
    stats: {
      assignedApplications: number
      newAssignedApplications: number
      pendingCallbacks: number
      followUpsDue: number
      inProgress: number
      completed: number
      unreadNotifications: number
    }
    recentApplications: StaffApplicationRow[]
    upcomingFollowUps: Array<{
      id: string
      scheduledAt: string
      nextSteps: string | null
      application: {
        id: string
        referenceId: string
        customer: { user: { fullName: string; mobile: string } }
      }
    }>
    permittedServices: Array<{ id: string; name: string }>
  }>('/advisor/dashboard', { method: 'GET' })
}

export function getAdvisorApplications(params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  })
  const query = qs.toString()
  return apiRequest<{
    success: boolean
    applications: StaffApplicationRow[]
    pagination: PaginationMeta
  }>(`/advisor/applications${query ? `?${query}` : ''}`, { method: 'GET' })
}

export function getAdvisorFollowUps() {
  return apiRequest<{
    success: boolean
    followUps: Array<{
      id: string
      scheduledAt: string
      completedAt: string | null
      status: string
      callSummary: string | null
      nextSteps: string | null
      application: {
        id: string
        referenceId: string
        currentStatus: ApplicationStatus
        customer: { user: { fullName: string; mobile: string } }
        service: { name: string }
      }
    }>
  }>('/advisor/follow-ups', { method: 'GET' })
}

export function getAdvisorNotifications() {
  return apiRequest<{
    success: boolean
    unreadCount: number
    notifications: CustomerNotificationItem[]
  }>('/advisor/notifications', { method: 'GET' })
}

export function getAdvisorProfile() {
  return apiRequest<{
    success: boolean
    profile: {
      id: string
      fullName: string
      email: string | null
      mobile: string
      role: UserRole
      isActive: boolean
      createdAt: string
      advisorProfile: {
        id: string
        employeeCode: string | null
        designation: string | null
        department: string | null
        isAvailable: boolean
        servicePermissions: Array<{
          service: { id: string; name: string; category: { name: string } }
        }>
      } | null
    }
  }>('/advisor/profile', { method: 'GET' })
}

export type CallOutcome =
  | 'CALL_CONNECTED'
  | 'NO_ANSWER'
  | 'BUSY'
  | 'CUSTOMER_REQUESTED_CALLBACK'
  | 'CUSTOMER_INTERESTED'
  | 'CUSTOMER_NOT_INTERESTED'
  | 'WRONG_NUMBER'

export type FollowUpStatus = 'PENDING' | 'SCHEDULED' | 'COMPLETED' | 'MISSED' | 'CANCELLED'

export interface StaffApplicationDetail {
  id: string
  referenceId: string
  submittedFormData: Record<string, unknown>
  preferredContactTime: string | null
  additionalMessage: string | null
  currentStatus: ApplicationStatus
  checklistSnapshot:
    | Array<{ documentName: string; description?: string | null; isRequired?: boolean }>
    | {
        version?: number
        items?: Array<{ documentName: string; description?: string | null; isRequired?: boolean }>
      }
  documentsCollectedExternally: boolean
  externalCollectionDate: string | null
  externalCollectionNotes: string | null
  createdAt: string
  updatedAt: string
  customer: {
    id: string
    city: string | null
    state: string | null
    occupation: string | null
    user: { id: string; fullName: string; mobile: string; email: string | null }
  }
  service: {
    id: string
    name: string
    slug: string
    category: { id: string; name: string }
  }
  assignments: Array<{
    id: string
    isActive: boolean
    assignedAt: string
    unassignedAt: string | null
    advisor: { id: string; fullName: string; email: string | null; mobile: string }
    assignedBy: { id: string; fullName: string } | null
  }>
  statusHistory: Array<{
    id: string
    fromStatus: ApplicationStatus | null
    toStatus: ApplicationStatus
    remarks: string | null
    createdAt: string
    changedBy: { id: string; fullName: string; role: UserRole } | null
  }>
  internalNotes: Array<{
    id: string
    content: string
    createdAt: string
    author: { id: string; fullName: string; role: UserRole }
  }>
  followUps: Array<{
    id: string
    scheduledAt: string
    completedAt: string | null
    callDateTime: string | null
    callOutcome: CallOutcome | null
    status: FollowUpStatus
    callSummary: string | null
    nextSteps: string | null
    createdAt: string
    advisor: { id: string; fullName: string }
  }>
}

export interface StaffFollowUpRow {
  id: string
  scheduledAt: string
  completedAt: string | null
  callDateTime: string | null
  callOutcome: CallOutcome | null
  status: FollowUpStatus
  callSummary: string | null
  nextSteps: string | null
  advisor: { id: string; fullName: string }
  application: {
    id: string
    referenceId: string
    currentStatus: ApplicationStatus
    customer: { user: { fullName: string; mobile: string } }
    service: { name: string }
  }
}

export function submitPublicApplication(payload: {
  fullName: string
  mobile: string
  email?: string
  service: string
  city?: string
  preferredContactTime?: string
  message?: string
  extraDetails?: Record<string, string>
  idempotencyKey?: string
  consent: boolean
}) {
  return apiRequest<{
    success: boolean
    message: string
    referenceId: string
    application: { id: string; referenceId: string; currentStatus: ApplicationStatus }
  }>('/applications', { method: 'POST', body: payload })
}

export function getSharedNotifications() {
  return apiRequest<{
    success: boolean
    unreadCount: number
    notifications: Array<CustomerNotificationItem & { metadata?: { applicationId?: string; referenceId?: string } | null }>
  }>('/notifications', { method: 'GET' })
}

export function markSharedNotificationRead(id: string) {
  return apiRequest<{ success: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  })
}

export function markAllSharedNotificationsRead() {
  return apiRequest<{ success: boolean }>('/notifications/read-all', { method: 'PATCH' })
}

export function getAdminApplicationDetail(id: string) {
  return apiRequest<{ success: boolean; application: StaffApplicationDetail }>(
    `/admin/applications/${encodeURIComponent(id)}`,
    { method: 'GET' },
  )
}

export function assignAdminApplication(id: string, advisorId: string | null) {
  return apiRequest<{ success: boolean; message: string; application: StaffApplicationDetail }>(
    `/admin/applications/${encodeURIComponent(id)}/assign`,
    { method: 'PATCH', body: { advisorId } },
  )
}

export function updateAdminApplicationStatus(
  id: string,
  payload: { status: ApplicationStatus; remarks?: string; customerMessage?: string },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/applications/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: payload },
  )
}

export function updateAdminExternalCollection(
  id: string,
  payload: {
    documentsCollectedExternally: boolean
    externalCollectionDate?: string | null
    externalCollectionNotes?: string | null
  },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/applications/${encodeURIComponent(id)}/external-collection`,
    { method: 'PATCH', body: payload },
  )
}

export function addAdminApplicationNote(id: string, content: string) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/applications/${encodeURIComponent(id)}/notes`,
    { method: 'POST', body: { content } },
  )
}

export function createAdminFollowUp(
  id: string,
  payload: {
    advisorId?: string
    scheduledAt: string
    callDateTime?: string | null
    callOutcome?: CallOutcome | null
    callSummary?: string | null
    nextSteps?: string | null
    status?: FollowUpStatus
  },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/applications/${encodeURIComponent(id)}/follow-ups`,
    { method: 'POST', body: payload },
  )
}

export function getAdminFollowUps(filter = 'all') {
  return apiRequest<{ success: boolean; followUps: StaffFollowUpRow[] }>(
    `/admin/follow-ups?filter=${encodeURIComponent(filter)}`,
    { method: 'GET' },
  )
}

export function updateAdminFollowUp(
  id: string,
  payload: {
    status?: FollowUpStatus
    scheduledAt?: string
    callDateTime?: string | null
    callOutcome?: CallOutcome | null
    callSummary?: string | null
    nextSteps?: string | null
  },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/follow-ups/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: payload },
  )
}

export function getAdvisorApplicationDetail(id: string) {
  return apiRequest<{ success: boolean; application: StaffApplicationDetail }>(
    `/advisor/applications/${encodeURIComponent(id)}`,
    { method: 'GET' },
  )
}

export function updateAdvisorApplicationStatus(
  id: string,
  payload: { status: ApplicationStatus; remarks?: string; customerMessage?: string },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/advisor/applications/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: payload },
  )
}

export function updateAdvisorExternalCollection(
  id: string,
  payload: {
    documentsCollectedExternally: boolean
    externalCollectionDate?: string | null
    externalCollectionNotes?: string | null
  },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/advisor/applications/${encodeURIComponent(id)}/external-collection`,
    { method: 'PATCH', body: payload },
  )
}

export function addAdvisorApplicationNote(id: string, content: string) {
  return apiRequest<{ success: boolean; message: string }>(
    `/advisor/applications/${encodeURIComponent(id)}/notes`,
    { method: 'POST', body: { content } },
  )
}

export function createAdvisorFollowUp(
  id: string,
  payload: {
    scheduledAt: string
    callDateTime?: string | null
    callOutcome?: CallOutcome | null
    callSummary?: string | null
    nextSteps?: string | null
    status?: FollowUpStatus
  },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/advisor/applications/${encodeURIComponent(id)}/follow-ups`,
    { method: 'POST', body: payload },
  )
}

export function getAdvisorFollowUpsFiltered(filter = 'all') {
  return apiRequest<{ success: boolean; followUps: StaffFollowUpRow[] }>(
    `/advisor/follow-ups?filter=${encodeURIComponent(filter)}`,
    { method: 'GET' },
  )
}

export function updateAdvisorFollowUp(
  id: string,
  payload: {
    status?: FollowUpStatus
    scheduledAt?: string
    callDateTime?: string | null
    callOutcome?: CallOutcome | null
    callSummary?: string | null
    nextSteps?: string | null
  },
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/advisor/follow-ups/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: payload },
  )
}

export function getPublicServices() {
  return apiRequest<{
    success: boolean
    categories: PublicCategoryItem[]
    services: PublicServiceItem[]
    disclaimer: string
  }>('/services', { method: 'GET', cache: 'no-store' })
}

export function getPublicServiceBySlug(slug: string) {
  return apiRequest<{
    success: boolean
    service: PublicServiceItem
    disclaimer: string
  }>(`/services/${encodeURIComponent(slug)}`, { method: 'GET', cache: 'no-store' })
}

export function getAdminCategories() {
  return apiRequest<{ success: boolean; categories: AdminCategoryRow[] }>('/admin/categories', {
    method: 'GET',
  })
}

export function createAdminCategory(payload: {
  name: string
  slug?: string
  description?: string | null
  displayOrder?: number
  isActive?: boolean
}) {
  return apiRequest<{ success: boolean; message: string; category: AdminCategoryRow }>(
    '/admin/categories',
    { method: 'POST', body: payload },
  )
}

export function updateAdminCategory(
  id: string,
  payload: {
    name?: string
    slug?: string
    description?: string | null
    displayOrder?: number
    isActive?: boolean
  },
) {
  return apiRequest<{ success: boolean; message: string; category: AdminCategoryRow }>(
    `/admin/categories/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: payload },
  )
}

export function createAdminService(payload: {
  categoryId: string
  name: string
  slug?: string
  shortDescription: string
  detailedDescription?: string | null
  icon?: string | null
  displayOrder?: number
  isActive?: boolean
}) {
  return apiRequest<{ success: boolean; message: string; service: AdminServiceOption }>(
    '/admin/services',
    { method: 'POST', body: payload },
  )
}

export function updateAdminService(
  id: string,
  payload: {
    categoryId?: string
    name?: string
    slug?: string
    shortDescription?: string
    detailedDescription?: string | null
    icon?: string | null
    displayOrder?: number
    isActive?: boolean
  },
) {
  return apiRequest<{ success: boolean; message: string; service: AdminServiceOption }>(
    `/admin/services/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: payload },
  )
}

export function updateAdminServiceStatus(id: string, isActive: boolean) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/services/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: { isActive } },
  )
}

export function getAdminServiceChecklists(serviceId: string) {
  return apiRequest<{
    success: boolean
    service: { id: string; name: string; slug: string }
    items: AdminChecklistItem[]
  }>(`/admin/services/${encodeURIComponent(serviceId)}/checklists`, { method: 'GET' })
}

export function createAdminChecklistItem(
  serviceId: string,
  payload: {
    documentName: string
    description?: string | null
    isRequired?: boolean
    displayOrder?: number
    isActive?: boolean
  },
) {
  return apiRequest<{ success: boolean; message: string; item: AdminChecklistItem }>(
    `/admin/services/${encodeURIComponent(serviceId)}/checklists`,
    { method: 'POST', body: payload },
  )
}

export function updateAdminChecklistItem(
  id: string,
  payload: {
    documentName?: string
    description?: string | null
    isRequired?: boolean
    displayOrder?: number
    isActive?: boolean
  },
) {
  return apiRequest<{ success: boolean; message: string; item: AdminChecklistItem }>(
    `/admin/checklists/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: payload },
  )
}

export function reorderAdminChecklistItems(serviceId: string, orderedIds: string[]) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/services/${encodeURIComponent(serviceId)}/checklists/reorder`,
    { method: 'PUT', body: { orderedIds } },
  )
}

export function deleteAdminChecklistItem(id: string) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/checklists/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export function getAdminReports() {
  return apiRequest<{
    success: boolean
    summary: {
      totalCustomers: number
      activeAdvisors: number
      totalApplications: number
      externalCollectedCount: number
    }
    auditLogs: Array<{
      id: string
      action: string
      entityType: string
      entityId: string | null
      ipAddress: string | null
      createdAt: string
      actor: { fullName: string; role: UserRole } | null
    }>
  }>('/admin/reports', { method: 'GET' })
}

/* ─────────────────────────── CREDIT HEALTH API ─────────────────────────── */

export type CreditHealthStatus =
  | 'NEW'
  | 'CONTACT_PENDING'
  | 'CONTACTED'
  | 'UNDER_REVIEW'
  | 'GUIDANCE_PROVIDED'
  | 'COMPLETED'
  | 'CANCELLED'

export type CreditHealthContactMethod = 'CALL' | 'WHATSAPP'

export type CreditHealthPaymentStatus =
  | 'NOT_REQUIRED'
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'REFUNDED'

export interface CreditHealthServiceItem {
  id: string
  name: string
  slug: string
  description: string
  price: number
  isActive: boolean
  displayOrder: number
  createdAt?: string
  updatedAt?: string
  _count?: { requests: number }
}

export interface CreditHealthTimelineEntry {
  status: CreditHealthStatus
  note?: string | null
  changedAt: string
  actorRole: string
}

export interface CustomerCreditHealthRequest {
  id: string
  referenceNumber: string
  serviceId: string
  serviceNameSnapshot: string
  servicePriceSnapshot: number
  paymentStatus: CreditHealthPaymentStatus
  fullName: string
  mobile: string
  email: string | null
  preferredContactMethod: CreditHealthContactMethod
  preferredContactTime: string | null
  customerDescription: string
  consentAccepted: boolean
  consentAcceptedAt: string
  status: CreditHealthStatus
  advisorResponse: string | null
  statusTimeline: CreditHealthTimelineEntry[]
  createdAt: string
  updatedAt: string
  completedAt: string | null
  service: {
    id: string
    name: string
    slug: string
    description: string
    price: number
  }
  assignedAdvisor: { id: string; fullName: string } | null
}

export interface StaffCreditHealthRequest extends CustomerCreditHealthRequest {
  customerId: string
  assignedAdvisorId: string | null
  internalNotes: string | null
  customer: {
    id: string
    city: string | null
    state: string | null
    user: {
      id: string
      fullName: string
      mobile: string
      email: string | null
    }
  }
}

export function getCustomerCreditHealthServices() {
  return apiRequest<{ success: boolean; services: CreditHealthServiceItem[] }>(
    '/customer/credit-health/services',
    { method: 'GET' },
  )
}

export function createCustomerCreditHealthRequest(payload: {
  serviceId: string
  fullName: string
  mobile: string
  email?: string | null
  preferredContactMethod: CreditHealthContactMethod
  preferredContactTime?: string | null
  customerDescription: string
  consentAccepted: boolean
}) {
  return apiRequest<{ success: boolean; request: CustomerCreditHealthRequest }>(
    '/customer/credit-health/requests',
    { method: 'POST', body: payload },
  )
}

export function getCustomerCreditHealthRequests() {
  return apiRequest<{ success: boolean; requests: CustomerCreditHealthRequest[] }>(
    '/customer/credit-health/requests',
    { method: 'GET' },
  )
}

export function getCustomerCreditHealthRequestDetail(id: string) {
  return apiRequest<{ success: boolean; request: CustomerCreditHealthRequest }>(
    `/customer/credit-health/requests/${encodeURIComponent(id)}`,
    { method: 'GET' },
  )
}

export function getAdminCreditHealthRequests(
  params: Record<string, string | number | undefined> = {},
) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  })
  const query = qs.toString()
  return apiRequest<{
    success: boolean
    stats: {
      totalRequests: number
      newRequests: number
      awaitingContact: number
      underReview: number
      completed: number
    }
    requests: StaffCreditHealthRequest[]
    filters: {
      services: Array<{ id: string; name: string; price: number }>
      advisors: Array<{ id: string; fullName: string }>
    }
    pagination: PaginationMeta
  }>(`/admin/credit-health/requests${query ? `?${query}` : ''}`, { method: 'GET' })
}

export function getAdminCreditHealthRequestDetail(id: string) {
  return apiRequest<{
    success: boolean
    request: StaffCreditHealthRequest
    auditLogs: Array<{
      id: string
      action: string
      metadata: unknown
      createdAt: string
      actor: { id: string; fullName: string; role: UserRole } | null
    }>
  }>(`/admin/credit-health/requests/${encodeURIComponent(id)}`, { method: 'GET' })
}

export function updateAdminCreditHealthStatus(
  id: string,
  payload: { status: CreditHealthStatus; customerNote?: string | null },
) {
  return apiRequest<{ success: boolean; request: StaffCreditHealthRequest }>(
    `/admin/credit-health/requests/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: payload },
  )
}

export function assignAdminCreditHealthAdvisor(id: string, advisorId: string | null) {
  return apiRequest<{ success: boolean; request: StaffCreditHealthRequest }>(
    `/admin/credit-health/requests/${encodeURIComponent(id)}/assign`,
    { method: 'PATCH', body: { advisorId } },
  )
}

export function addAdminCreditHealthNote(id: string, note: string) {
  return apiRequest<{ success: boolean; request: StaffCreditHealthRequest }>(
    `/admin/credit-health/requests/${encodeURIComponent(id)}/notes`,
    { method: 'POST', body: { note } },
  )
}

export function getAdminCreditHealthServices() {
  return apiRequest<{ success: boolean; services: CreditHealthServiceItem[] }>(
    '/admin/credit-health/services',
    { method: 'GET' },
  )
}

export function createAdminCreditHealthService(payload: {
  name: string
  slug?: string
  description: string
  price: number
  displayOrder?: number
  isActive?: boolean
}) {
  return apiRequest<{ success: boolean; service: CreditHealthServiceItem }>(
    '/admin/credit-health/services',
    { method: 'POST', body: payload },
  )
}

export function updateAdminCreditHealthService(
  id: string,
  payload: {
    name?: string
    description?: string
    price?: number
    displayOrder?: number
    isActive?: boolean
  },
) {
  return apiRequest<{ success: boolean; service: CreditHealthServiceItem }>(
    `/admin/credit-health/services/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: payload },
  )
}

export function getAdvisorCreditHealthRequests(
  params: Record<string, string | number | undefined> = {},
) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  })
  const query = qs.toString()
  return apiRequest<{ success: boolean; requests: StaffCreditHealthRequest[] }>(
    `/advisor/credit-health/requests${query ? `?${query}` : ''}`,
    { method: 'GET' },
  )
}

export function getAdvisorCreditHealthRequestDetail(id: string) {
  return apiRequest<{ success: boolean; request: StaffCreditHealthRequest }>(
    `/advisor/credit-health/requests/${encodeURIComponent(id)}`,
    { method: 'GET' },
  )
}

export function updateAdvisorCreditHealthStatus(
  id: string,
  payload: { status: CreditHealthStatus; customerNote?: string | null },
) {
  return apiRequest<{ success: boolean; request: StaffCreditHealthRequest }>(
    `/advisor/credit-health/requests/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: payload },
  )
}

export function updateAdvisorCreditHealthResponse(
  id: string,
  payload: { advisorResponse: string; markGuidanceProvided?: boolean },
) {
  return apiRequest<{ success: boolean; request: StaffCreditHealthRequest }>(
    `/advisor/credit-health/requests/${encodeURIComponent(id)}/response`,
    { method: 'PATCH', body: payload },
  )
}

export function addAdvisorCreditHealthNote(id: string, note: string) {
  return apiRequest<{ success: boolean; request: StaffCreditHealthRequest }>(
    `/advisor/credit-health/requests/${encodeURIComponent(id)}/notes`,
    { method: 'POST', body: { note } },
  )
}
