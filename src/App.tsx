import { lazy, Suspense } from 'react'
import { useRoute } from '@/lib/router'
import { ToastProvider } from '@/components/ui/Toast'
import { Spinner } from '@/components/ui/States'
import PublicPage from '@/pages/PublicPage'

// The admin panel (editor included) is a separate chunk: visitors never download it.
const AdminApp = lazy(() => import('@/pages/AdminApp'))

export default function App() {
  const route = useRoute()
  return (
    <ToastProvider>
      {route.name === 'admin' ? (
        <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner label="Loading admin panel" /></div>}>
          <AdminApp path={route.path} />
        </Suspense>
      ) : (
        <PublicPage />
      )}
    </ToastProvider>
  )
}
