
// Removes uploaded files that were never attached to a submission.
// Call with: Authorization: Bearer <CLEANUP_SECRET>

import { fail, ok, preflight } from '../_shared/http.ts'
import { serviceClient } from '../_shared/supabase.ts'

const MAX_AGE_MS = 24 * 60 * 60 * 1000
const ROOT_PAGE_SIZE = 1000
const FILE_PAGE_SIZE = 1000
const DB_BATCH_SIZE = 100
const REMOVE_BATCH_SIZE = 100

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req)

  if (req.method !== 'POST') {
    return fail(req, 405, 'method_not_allowed', 'Use POST.')
  }

  const secret = Deno.env.get('CLEANUP_SECRET')

  if (
    !secret ||
    req.headers.get('authorization') !== `Bearer ${secret}`
  ) {
    return fail(req, 401, 'unauthorized', 'Unauthorized.')
  }

  try {
    const sb = serviceClient()
    let removed = 0

    for (const bucket of ['bug-attachments', 'suggestion-attachments']) {
      const storage = sb.storage.from(bucket)

      // List every root entry using pagination.
      const entries = []
      let rootOffset = 0

      while (true) {
        const { data, error } = await storage.list('', {
          limit: ROOT_PAGE_SIZE,
          offset: rootOffset,
        })

        if (error) {
          throw new Error(`Could not list ${bucket}: ${error.message}`)
        }

        const page = data ?? []
        entries.push(...page)

        if (page.length < ROOT_PAGE_SIZE) break

        rootOffset += page.length
      }

      for (const entry of entries) {
        // Root files are not upload-ticket folders.
        if (entry.id) continue

        // Upload ticket folders are generated UUIDs.
        if (!UUID_PATTERN.test(entry.name)) continue

        // List every file in this ticket folder.
        const files = []
        let fileOffset = 0

        while (true) {
          const { data, error } = await storage.list(entry.name, {
            limit: FILE_PAGE_SIZE,
            offset: fileOffset,
          })

          if (error) {
            throw new Error(
              `Could not list folder ${entry.name}: ${error.message}`,
            )
          }

          const page = data ?? []
          files.push(...page)

          if (page.length < FILE_PAGE_SIZE) break

          fileOffset += page.length
        }

        if (files.length === 0) continue

        // Unexpected nested folders are never deleted.
        if (files.some((file) => !file.id)) continue

        const now = Date.now()

        // Missing, invalid or recent timestamps cause the entire
        // folder to be skipped.
        const hasRecentOrUnknownFile = files.some((file) => {
          if (!file.created_at) return true

          const createdAt = new Date(file.created_at).getTime()

          if (!Number.isFinite(createdAt)) return true

          return now - createdAt < MAX_AGE_MS
        })

        if (hasRecentOrUnknownFile) continue

        const paths = files.map(
          (file) => `${entry.name}/${file.name}`,
        )

        // Check every path against the attachments table.
        // Any database error aborts cleanup instead of risking deletion.
        let hasReferencedFile = false

        for (let i = 0; i < paths.length; i += DB_BATCH_SIZE) {
          const batch = paths.slice(i, i + DB_BATCH_SIZE)

          const { data, error } = await sb
            .from('attachments')
            .select('storage_path')
            .in('storage_path', batch)

          if (error) {
            throw new Error(
              `Could not check attachment references: ${error.message}`,
            )
          }

          if (data && data.length > 0) {
            hasReferencedFile = true
            break
          }
        }

        // Never delete a ticket folder containing referenced files.
        if (hasReferencedFile) continue

        // Remove only after all checks have passed.
        for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
          const batch = paths.slice(i, i + REMOVE_BATCH_SIZE)

          const { error } = await storage.remove(batch)

          if (error) {
            throw new Error(
              `Could not remove files from ${entry.name}: ${error.message}`,
            )
          }

          removed += batch.length
        }
      }
    }

    return ok(req, { removed })
  } catch (err) {
    console.error(
      'cleanup-orphans',
      err instanceof Error ? err.message : err,
    )

    return fail(
      req,
      500,
      'cleanup_failed',
      'Cleanup could not be completed safely.',
    )
  }
})
