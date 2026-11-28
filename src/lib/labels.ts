import type { BugStatus, ChangeType, PostCategory, PublicationStatus, SuggestionStatus } from './types'

export const CATEGORY_LABELS: Record<PostCategory, string> = {
  release: 'Release',
  development: 'Development',
  maintenance: 'Maintenance',
  compatibility: 'Compatibility',
  announcement: 'Announcement',
}

export const CHANGE_LABELS: Record<ChangeType, string> = {
  added: 'Added',
  changed: 'Changed',
  fixed: 'Fixed',
  removed: 'Removed',
  known_issues: 'Known issues',
  custom: 'Custom',
}

export const PUBLICATION_LABELS: Record<PublicationStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
}

export const BUG_STATUS_LABELS: Record<BugStatus, string> = {
  received: 'Received',
  under_review: 'Under review',
  confirmed: 'Confirmed',
  fixed: 'Fixed',
  rejected: 'Rejected',
}

export const SUGGESTION_STATUS_LABELS: Record<SuggestionStatus, string> = {
  received: 'Received',
  under_review: 'Under review',
  planned: 'Planned',
  in_development: 'In development',
  implemented: 'Implemented',
  declined: 'Declined',
}

/** Tone used by status badges in the admin panel. */
export const STATUS_TONE: Record<string, 'neutral' | 'accent' | 'mint' | 'copper' | 'danger'> = {
  received: 'neutral',
  under_review: 'accent',
  confirmed: 'copper',
  fixed: 'mint',
  rejected: 'danger',
  planned: 'accent',
  in_development: 'copper',
  implemented: 'mint',
  declined: 'danger',
  draft: 'neutral',
  published: 'mint',
  archived: 'danger',
}
