export type DietType = 'ভেজ' | 'নন-ভেজ';
export type DifficultyLevel = 'সহজ' | 'মাঝারি' | 'কঠিন';
export type PlanTier = 'basic' | 'standard' | 'pro';
export type UserRole = 'member' | 'moderator' | 'admin';
export type SubscriptionStatus = 'active' | 'expired';

export type PageRoute =
  | { page: 'home' }
  | { page: 'recipes' }
  | { page: 'category'; categoryName: string }
  | { page: 'recipe-detail'; id: string }
  | { page: 'tips' }
  | { page: 'tip-detail'; id: string }
  | { page: 'blog' }
  | { page: 'blog-detail'; id: string }
  | { page: 'contact' }
  | { page: 'favorites' }
  | { page: 'login' }
  | { page: 'profile' }
  | { page: 'edit-profile' }
  | { page: 'notifications'; tab?: 'notifications' | 'messages' }
  | { page: 'admin' };

export type ActiveTab =
  | 'home'
  | 'recipes'
  | 'tips'
  | 'blog'
  | 'contact'
  | 'favorites'
  | 'login'
  | 'profile'
  | 'notifications'
  | 'admin';

export interface Recipe {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  cuisine: string;
  dietType: DietType;
  category: string;
  cookTime: string;
  prepTime?: string;
  difficulty: DifficultyLevel;
  servings?: string;
  rating: number;
  ratingCount: number;
  isPremium: boolean;
  isFeatured: boolean;
  orderIndex: number;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  /** Where the recipe comes from: free recipes from the Blogger site, premium text from Firestore. */
  source?: 'blogger' | 'firestore';
  /** Free Blogger recipes carry their whole text (read with the blog's feed). */
  content?: RecipeContent | null;
  /** The recipe's page on the Blogger site, for sharing. */
  webUrl?: string;
}

export interface RecipeContent {
  ingredients: string[];
  steps: string[];
  stepImages?: string[];
  chefTip: string;
  updatedAt?: unknown;
}

export interface RecipeCategory {
  id: string;
  name: string;
  iconKey?: string;
  iconImageUrl?: string;
  orderIndex: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecipeComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhotoUrl?: string;
  text: string;
  parentCommentId?: string;
  replyToUid?: string;
  replyToName?: string;
  /** Optional photo the commenter attached (compressed data URL). */
  imageUrl?: string;
  createdAt?: unknown;
  /** Set by the admin app: the comment stays in the database but the app doesn't show it. */
  hidden?: boolean;
  /** A reply written from the admin app (only an admin can set this). */
  byAdmin?: boolean;
}

export interface RecipeHistoryEntry {
  recipeId: string;
  viewedAt: number;
}

export type NotificationType =
  | 'comment_reply'
  | 'payment_approved'
  | 'payment_rejected'
  | 'payment_pending'
  | 'free_limit_reached'
  | 'pro_limit_reached'
  | 'plan_expiry_reminder'
  | 'admin_message';

export interface UserNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  recipeId?: string;
  orderId?: string;
  senderUid?: string;
  senderName?: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phoneNumber?: string;
  photoURL?: string;
  address?: string;
  age?: number;
  role: UserRole;
  subscriptionPlan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt?: unknown;
  lastOrderId?: string;
  favoriteRecipeIds: string[];
  unlockedRecipeIds?: string[];
  freeUnlockedRecipeIds?: string[];
  premiumUnlockedRecipeIds?: string[];
  premiumRecipeQuota?: number;
  viewedHistory?: RecipeHistoryEntry[];
  isOnline?: boolean;
  lastActiveAt?: unknown;
  lastLoginDevice?: string;
  lastLoginLocation?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: 'admin' | 'user';
  text: string;
  createdAt?: unknown;
}

export interface DirectMessageThread {
  userId: string;
  userName: string;
  userContact?: string;
  userPhotoURL?: string;
  lastMessage: string;
  lastSenderRole: 'admin' | 'user';
  unreadByAdmin: number;
  unreadByUser: number;
  updatedAt?: unknown;
}

export interface CookingTip {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  readTime: string;
  /** Thumbnail (a data: picture or a web address); optional. */
  imageUrl?: string;
  isPublished: boolean;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  authorName: string;
  category: string;
  readTime: string;
  isPublished: boolean;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type RecycleBinItemType = 'recipe' | 'tip' | 'blog';

export interface RecycleBinItem {
  id: string;
  itemType: RecycleBinItemType;
  originalId: string;
  title: string;
  subtitle?: string;
  category?: string;
  payloadJson: string;
  deletedByUid: string;
  deletedByName: string;
  deletedAt?: unknown;
  expiresAt?: unknown;
}

export type RecipeFontKey =
  | 'bensen'
  | 'atma'
  | 'alkatra'
  | 'galada'
  | 'tiro-italic'
  | 'noto-serif'
  | 'tiro'
  | 'hind-siliguri'
  | 'anek-bangla'
  | 'baloo-da-2'
  | 'mina'
  | 'noto-sans';

export type NormalizedFontSizeKey = '100' | '105' | '110' | '115' | '120';

export type FontSizeKey = NormalizedFontSizeKey | 'sm' | 'md' | 'lg' | 'xl';

export interface SiteSettings {
  siteName: string;
  tagline: string;
  announcementText?: string;
  showAnnouncement: boolean;
  paymentBkashNumber?: string;
  paymentNagadNumber?: string;
  paymentInstructions?: string;
  recipeFontDesktop?: RecipeFontKey;
  recipeFontMobile?: RecipeFontKey;
  recipeFontSizeDesktop?: FontSizeKey;
  recipeFontSizeMobile?: FontSizeKey;
  adminFontFamily?: RecipeFontKey;
  adminFontMobile?: RecipeFontKey;
  adminFontSize?: FontSizeKey;
  adminFontSizeMobile?: FontSizeKey;
  profileFontFamily?: RecipeFontKey;
  profileFontMobile?: RecipeFontKey;
  profileFontSize?: FontSizeKey;
  profileFontSizeMobile?: FontSizeKey;
  homeFontFamily?: RecipeFontKey;
  homeFontMobile?: RecipeFontKey;
  homeFontSize?: FontSizeKey;
  homeFontSizeMobile?: FontSizeKey;
  blogTipsFontFamily?: RecipeFontKey;
  blogTipsFontMobile?: RecipeFontKey;
  blogTipsFontSize?: FontSizeKey;
  blogTipsFontSizeMobile?: FontSizeKey;
  authFontFamily?: RecipeFontKey;
  authFontMobile?: RecipeFontKey;
  authFontSize?: FontSizeKey;
  authFontSizeMobile?: FontSizeKey;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  seoAuthor?: string;
  canonicalBaseUrl?: string;
  seoRobotsPolicy?: 'index, follow' | 'noindex, nofollow';
  googleSiteVerification?: string;
  googleVerificationFile?: string;
  bingSiteVerification?: string;
  googleAnalyticsId?: string;
  robotsTxtExtra?: string;
  socialShareImageUrl?: string;
  socialShareTitle?: string;
  socialShareDescription?: string;
  socialShareImageAlt?: string;
  twitterHandle?: string;
  fbAppId?: string;
  showRecipeShareButton?: boolean;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerNote?: string;
  adminPhotoUrl?: string;
  adminDisplayName?: string;
  updatedAt?: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read';
  createdAt?: unknown;
}
