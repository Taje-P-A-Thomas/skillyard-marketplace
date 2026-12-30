import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

type Icon = ComponentProps<typeof Ionicons>['name'];

export const CATEGORIES: { id: string; name: string; icon: Icon; from: string; to: string }[] = [
  { id: 'design', name: 'Design', icon: 'color-palette', from: '#34D399', to: '#047857' },
  { id: 'photography', name: 'Photography', icon: 'camera', from: '#FBBF24', to: '#B45309' },
  { id: 'home', name: 'Home repairs', icon: 'construct', from: '#60A5FA', to: '#1D4ED8' },
  { id: 'tutoring', name: 'Tutoring', icon: 'school', from: '#A78BFA', to: '#6D28D9' },
  { id: 'beauty', name: 'Beauty', icon: 'sparkles', from: '#F472B6', to: '#BE185D' },
  { id: 'tech', name: 'Tech help', icon: 'laptop', from: '#38BDF8', to: '#0369A1' },
  { id: 'events', name: 'Events and catering', icon: 'restaurant', from: '#FB923C', to: '#C2410C' },
  { id: 'writing', name: 'Writing', icon: 'create', from: '#4ADE80', to: '#15803D' },
];
export const cat = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

export type Pkg = { price: number; days: number; features: string[] };
export type PackageName = 'basic' | 'standard' | 'premium';
export type Listing = {
  id: number;
  title: string;
  category: string;
  description: string;
  status: string;
  packages: Record<PackageName, Pkg>;
  seller_id: number;
  seller_name: string;
  seller_headline: string;
  seller_location: string;
  seller_color: string;
  rating: number;
  review_count: number;
  orders_count: number;
};
export type User = {
  id: number;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  headline: string;
  location: string;
  color: string;
  wallet: number;
};

export type OrderStatus =
  'awaiting_payment' | 'in_progress' | 'delivered' | 'completed' | 'cancelled' | 'disputed' | 'refunded';
export type OrderRow = {
  id: number;
  status: OrderStatus;
  package: PackageName;
  price: number;
  buyer_fee: number;
  days: number;
  created_at: string;
  listing_id: number;
  listing_title: string;
  category: string;
  buyer_name: string;
  buyer_color: string;
  seller_name: string;
  seller_color: string;
};

export const BUYER_FEE = 0.05;
export const COMMISSION = 0.1;

// Colour roles: green = done, amber = waiting on someone, orange = needs a decision (dispute),
// blue = in progress, gray = neutral or closed. Red is kept for errors and destructive buttons.
export const STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'blue' | 'orange' | 'red' | 'gray' }> = {
  awaiting_payment: { label: 'Awaiting payment', tone: 'gray' },
  in_progress: { label: 'In progress', tone: 'blue' },
  delivered: { label: 'Delivered', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'gray' },
  disputed: { label: 'In dispute', tone: 'orange' },
  refunded: { label: 'Refunded', tone: 'gray' },
};

export const money = (n: number) => 'J$' + Math.round(Number(n) || 0).toLocaleString();
export const compact = (n: number) => (n >= 1000 ? 'J$' + (Math.round(n / 100) / 10).toLocaleString() + 'k' : money(n));
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
export const pkgLabel = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);

export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
