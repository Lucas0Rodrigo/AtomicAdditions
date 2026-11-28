export type PostCategory = 'release' | 'development' | 'maintenance' | 'compatibility' | 'announcement'
export type PublicationStatus = 'draft' | 'published' | 'archived'
export type ChangeType = 'added' | 'changed' | 'fixed' | 'removed' | 'known_issues' | 'custom'

export interface ChangeSection {
  id: string
  type: ChangeType
  label?: string
  items: string[]
}

export interface ChangelogPost {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string
  category: PostCategory
  mod_version: string | null
  minecraft_version: string | null
  mod_loader: string | null
  cover_image: string | null
  cover_caption: string | null
  video_url: string | null
  technical_note: string | null
  structured_changes: ChangeSection[]
  publication_status: PublicationStatus
  published_at: string | null
  created_at: string
  updated_at: string
}

export type SubmissionKind = 'bug' | 'suggestion'
export type BugStatus = 'received' | 'under_review' | 'confirmed' | 'fixed' | 'rejected'
export type SuggestionStatus = 'received' | 'under_review' | 'planned' | 'in_development' | 'implemented' | 'declined'

export interface BugReport {
  id: string
  public_reference: string
  title: string
  minecraft_version: string
  mod_version: string
  mod_loader: string
  other_loader: string | null
  description: string
  reproduction_steps: string[]
  contact_email: string | null
  github_username: string | null
  status: BugStatus
  admin_notes: string
  created_at: string
  updated_at: string
}

export interface Suggestion {
  id: string
  public_reference: string
  title: string
  category: string
  description: string
  contact_email: string | null
  github_username: string | null
  status: SuggestionStatus
  admin_notes: string
  created_at: string
  updated_at: string
}

export interface Attachment {
  id: string
  bug_report_id: string | null
  suggestion_id: string | null
  original_filename: string
  storage_path: string
  mime_type: string
  file_size: number
  created_at: string
}
