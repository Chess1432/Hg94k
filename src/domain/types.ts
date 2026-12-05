export type UserRole = 'customer' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type OrderStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  company?: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DomainOffering {
  id: string;
  tld: string;
  category: string;
  registerPriceThb: number;
  renewPriceThb: number;
  privacyIncluded: boolean;
  active: boolean;
  description: string;
  updatedAt?: unknown;
}

export interface DomainCheckResult {
  domainName: string;
  tldId: string;
  tld: string;
  available: boolean;
  statusLabel: string;
  reason: string;
  registerPriceThb: number;
  renewPriceThb: number;
  privacyIncluded: boolean;
  isSandbox: true;
}

export interface DomainOrder {
  id?: string;
  orderCode: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  domainName: string;
  tldId: string;
  tld: string;
  years: number;
  quotedPriceThb: number;
  addons: string[];
  status: OrderStatus;
  isSandbox: boolean;
  customerNote?: string;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id?: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetCollection: 'orders' | 'domains' | 'users' | 'system';
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface RegistrarAdapterInfo {
  adapterName: string;
  mode: 'sandbox' | 'live';
  liveRegistrarConnected: boolean;
  paymentGatewayConnected: boolean;
  disclaimer: string;
}

export interface RegistrarCheckRequest {
  query: string;
  tlds?: string[];
  catalog: DomainOffering[];
}

export interface RegistrarCheckResponse {
  normalizedLabel: string;
  results: DomainCheckResult[];
  adapter: RegistrarAdapterInfo;
}

export interface RegistrarAdapter {
  getInfo(): RegistrarAdapterInfo;
  checkAvailability(req: RegistrarCheckRequest): Promise<RegistrarCheckResponse>;
}
