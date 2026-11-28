// Optional maintenance job: removes uploaded files that were never attached to
// a submission (the visitor closed the tab between upload and submit).
// Call it daily with:  Authorization: Bearer <CLEANUP_SECRET>
import { fail, ok, preflight } from '../_shared/http.ts'
import { serviceClient } from '../_shared/supabase.ts'

const MAX_AGE_MS = 24 * 60 * 60 * 1000

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req)
  const secret = Deno.env.get('CLEANUP_SECRET')
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return fail(req, 401, 'unauthorized', 'Unauthorized.')

  const sb = serviceClient()
  let removed = 0
  for (const bucket of ['bug-attachments', 'suggestion-attachments']) {
    const storage = sb.storage.from(bucket)
    const { data: entries } = await storage.list('', { limit: 1000 })
    for (const entry of entries ?? []) {
      if (entry.id) continue // only folders (one folder per upload ticket)
      const { data: files } = await storage.list(entry.name, { limit: 100 })
      if (!files?.length) continue
      const tooRecent = files.some((f) => Date.now() - new Date(f.created_at ?? Date.now()).getTime() < MAX_AGE_MS)
      if (tooRecent) continue
      const paths = files.map((f) => `${entry.name}/${f.name}`)
      const { data: referenced } = await sb.from('attachments').select('storage_path').in('storage_path', paths)
      if (referenced?.length) continue
      await storage.remove(paths)
      removed += paths.length
    }
  }
  return ok(req, { removed })
})
