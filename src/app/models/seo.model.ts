export type SeoEntityType = 'page' | 'product' | 'category' | 'sub_category' | 'brand';

export type SearchIntent = 'transactional' | 'commercial' | 'informational' | 'navigational';

export interface SeoEntity {
  id: string;
  entityType: SeoEntityType;
  entityId: string;
  name: string;
  seoTitle: string;
  metaDescription: string;
  preferredSlug: string;
  canonicalUrl: string;
  h1Heading?: string;
  mainPageDescription?: string;
  targetKeyword?: string;
  relatedKeywords?: string[];
  searchIntent?: SearchIntent;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  twitterCard?: 'summary_large_image' | 'summary';
  robotsIndex: boolean;
  robotsFollow: boolean;
  isPublished: boolean;
  seoNotes?: string;
  lastModified?: string;
  seoScore?: number;
}

export interface SeoImageItem {
  id: string;
  entityType: 'product' | 'category' | 'sub_category' | 'brand' | 'banner';
  entityId: string;
  entityName: string;
  imageUrl: string;
  altText: string;
  imageTitle?: string;
  fileName: string;
  dimensions?: string;
  isDecorative: boolean;
  updatedAt: string;
}

export interface SeoRedirectItem {
  id: string;
  sourceUrl: string;
  destinationUrl: string;
  statusCode: 301 | 302;
  reason?: string;
  isActive: boolean;
  hitsCount: number;
  createdAt: string;
}

export interface SeoRobotsConfig {
  content: string;
  sitemapUrl: string;
  disallowedPaths: string[];
  allowedPaths: string[];
  lastUpdated: string;
}

export interface SeoAuditIssue {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: 'meta' | 'headings' | 'canonical' | 'links' | 'images' | 'schema' | 'sitemap';
  pageUrl: string;
  title: string;
  description: string;
  recommendation: string;
  autoFixable: boolean;
  isResolved: boolean;
  dismissed?: boolean;
}

export interface SeoKeywordItem {
  id: string;
  keyword: string;
  searchIntent: SearchIntent;
  targetPageUrl: string;
  targetEntityType: string;
  targetEntityId: string;
  notes?: string;
  status: 'planned' | 'in_progress' | 'ranking' | 'archived';
  addedAt: string;
}

export interface GoogleSearchConsoleConfig {
  isConnected: boolean;
  siteUrl: string;
  propertyId: string;
  serviceAccountConfigured: boolean;
  lastSync?: string;
  error?: string;
}

export interface GoogleAnalyticsConfig {
  isConnected: boolean;
  measurementId: string;
  streamName?: string;
  lastSync?: string;
}
