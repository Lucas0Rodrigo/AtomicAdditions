import { useCallback, useEffect, useState } from 'react'
import { AdminShell } from '@/components/admin/AdminShell'
import { Dashboard } from '@/components/admin/Dashboard'
import { LoginForm } from '@/components/admin/LoginForm'
import { PostEditor } from '@/components/admin/PostEditor'
import { PostList } from '@/components/admin/PostList'
import { SettingsPage } from '@/components/admin/SettingsPage'
import { SubmissionDetail } from '@/components/admin/SubmissionDetail'
import { SubmissionList } from '@/components/admin/SubmissionList'
import { Button } from '@/components/ui/Button'
import { ErrorState, Spinner } from '@/components/ui/States'
import { navigate } from '@/lib/router'
import { isSupabaseConfigured } from '@/lib/supabase'
import { fetchAdminProfile, getSession, onAuthChange, signOut } from '@/services/admin'

type Gate = { state: 'loading' } | { state: 'signedOut' } | { state: 'forbidden' } | { state: 'ready'; name: string }

export default function AdminApp({ path }: { path: string[] }) {
  const [gate, setGate] = useState<Gate>({ state: 'loading' })

  const check = useCallback(async () => {
    const session = await getSession()
    if (!session) return setGate({ state: 'signedOut' })
    // Authorization lives in the database: only administrators can read admin_profiles.
    const profile = await fetchAdminProfile()
    setGate(profile ? { state: 'ready', name: profile.display_name } : { state: 'forbidden' })
  }, [])

  useEffect(() => {
    document.title = 'Admin - Atomic Additions'
    if (!isSupabaseConfigured) return
    void check()
    return onAuthChange(() => void check())
  }, [check])

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <ErrorState title="The admin panel needs a backend">
          Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then rebuild. See docs/SITE.md, section 3.
        </ErrorState>
      </div>
    )
  }

  if (gate.state === 'loading') return <div className="grid min-h-screen place-items-center"><Spinner label="Checking your session" /></div>
  if (gate.state === 'signedOut') return <LoginForm />
  if (gate.state === 'forbidden') {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <ErrorState
          title="This account is not an administrator"
          action={<div className="flex gap-2"><Button small onClick={() => void signOut()}>Sign out</Button><Button small variant="ghost" onClick={() => navigate('#/')}>Back to the site</Button></div>}
        >
          You are signed in, but the account has not been linked to the admin list. See docs/SITE.md, section 5.
        </ErrorState>
      </div>
    )
  }

  const [section = '', a, b] = path
  let view: React.ReactNode
  if (section === 'reports') view = a ? <SubmissionDetail key={a} kind="bug" id={a} /> : <SubmissionList kind="bug" />
  else if (section === 'suggestions') view = a ? <SubmissionDetail key={a} kind="suggestion" id={a} /> : <SubmissionList kind="suggestion" />
  else if (section === 'changelog') view = a ? <PostEditor key={a} id={a} /> : <PostList />
  else if (section === 'settings') view = <SettingsPage />
  else view = <Dashboard />
  void b

  return (
    <AdminShell section={section} displayName={gate.name} onSignOut={() => void signOut()}>
      {view}
    </AdminShell>
  )
}
