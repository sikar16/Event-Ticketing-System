export interface PageMeta {
  page: number;
  page_size: number;
  total: number;
}

export interface Envelope<T> {
  data: T;
}

export interface Paged<T> {
  data: T[];
  meta: PageMeta;
}

export interface ApiError {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export type Role = 'attendee' | 'organizer' | 'staff';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
}

export interface Session {
  access_token: string;
  user: User;
}
