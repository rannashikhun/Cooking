/**
 * Where each kind of data lives, for the current database ('v1') and the new
 * project's plan ('v2', mobile/docs/NEW_FIREBASE_SCHEMA.md). Screens never
 * write a collection name themselves; they ask here.
 */
import type { SchemaVersion } from './connection';

export interface SchemaPaths {
  schema: SchemaVersion;
  /** [collection, doc] of the app's look/switches/limits document. */
  appConfig: [string, string];
  recipes: string;
  /** Sub-document with the full recipe text: recipes/{id}/{contentPath[0]}/{contentPath[1]}. */
  recipeContent: [string, string];
  categories: string;
  users: string;
  plans: string;
  /** Google Play membership records, one per user id. */
  playMembers: string;
  playPurchases: string;
  /** Per-user ad unlock counter. */
  adUsage: string;
  /** Old website payment orders (manual bKash/Nagad...). */
  siteOrders: string;
  expenses: string;
  /** Admin/moderator lists. v1: two collections; v2: one roles collection. */
  admins: string;
  moderators: string;
  roles: string;
  /** Totals kept by server functions (v2 only). */
  statsTotals: [string, string] | null;
  tips: string;
  blogPosts: string;
  /** Admin-only store: hidden (draft) recipes and dismissed repo drafts are kept here. */
  recycleBin: string;
}

const V1: SchemaPaths = {
  schema: 'v1',
  appConfig: ['appConfig', 'main'],
  recipes: 'recipes',
  recipeContent: ['content', 'detail'],
  categories: 'categories',
  users: 'users',
  plans: 'subscriptionPlans',
  playMembers: 'appMemberships',
  playPurchases: 'playPurchases',
  adUsage: 'adUnlocks',
  siteOrders: 'subscriptionOrders',
  expenses: 'adminExpenses',
  admins: 'admins',
  moderators: 'moderators',
  roles: '',
  statsTotals: null,
  tips: 'tips',
  blogPosts: 'blogPosts',
  recycleBin: 'recycleBin',
};

const V2: SchemaPaths = {
  schema: 'v2',
  appConfig: ['config', 'app'],
  recipes: 'recipes',
  recipeContent: ['content', 'detail'],
  categories: 'categories',
  users: 'users',
  plans: 'plans',
  playMembers: 'entitlements',
  playPurchases: 'playPurchases',
  adUsage: 'usage',
  siteOrders: 'legacyOrders',
  expenses: 'adminExpenses',
  admins: '',
  moderators: '',
  roles: 'roles',
  statsTotals: ['stats', 'totals'],
  tips: 'tips',
  blogPosts: 'blogPosts',
  recycleBin: 'recycleBin',
};

export const pathsFor = (s: SchemaVersion): SchemaPaths => (s === 'v2' ? V2 : V1);

/** The bootstrapped admin and moderator accounts the current rules know by email. */
export const BOOTSTRAP_ADMIN_EMAIL = 'rannashikhun@gmail.com';
export const BOOTSTRAP_MODERATOR_EMAIL = 'p8801764484696@phone.rannashikhun.app';
