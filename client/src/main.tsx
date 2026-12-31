import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, StrictMode, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration, useRouteError } from 'react-router'
import { Toaster } from 'sonner'
import { ErrorState, Loading } from './components/bits'
import { queryClient, useAuth } from './hooks/data'
import './hooks/install'
import { useLive } from './hooks/live'
import { ready } from './i18n'
import './index.css'
import { AccountLayout, RequireUser } from './layouts/AccountLayout'
import { ShopLayout } from './layouts/ShopLayout'
import { useDark } from './lib/theme'

const from = <T extends Record<string, unknown>>(load: () => Promise<T>, name: keyof T) => lazy(async () => ({ default: (await load())[name] as React.ComponentType }))
const auth = () => import('./pages/Auth'), account = () => import('./pages/account/Account'), misc = () => import('./pages/Misc')
const Favorites = lazy(() => import('./pages/Favorites'))
const [Home, Catalog, ProductPage, Cart, Confirmation, Admin] = [
  lazy(() => import('./pages/Home')), lazy(() => import('./pages/Catalog')), lazy(() => import('./pages/ProductPage')), lazy(() => import('./pages/Cart')), lazy(() => import('./pages/Confirmation')),
  // Téléchargé uniquement quand on ouvre /admin.
  lazy(() => import('./features/admin/AdminApp')),
]
const [Login, Register, Forgot, Reset] = [from(auth, 'Login'), from(auth, 'Register'), from(auth, 'Forgot'), from(auth, 'Reset')]
const [Orders, OrderDetail, Reviews, Notifications, Profile] = [from(account, 'Orders'), from(account, 'OrderDetail'), from(account, 'Reviews'), from(account, 'Notifications'), from(account, 'Profile')]
const [LegalNotice, Privacy, NotFound] = [from(misc, 'LegalNotice'), from(misc, 'Privacy'), from(misc, 'NotFound')]

function Root() {
  const { user } = useAuth()
  const dark = useDark()
  useLive(user)
  // La notification du téléphone ouvre un lien dans la page déjà ouverte.
  useEffect(() => { if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js') }, [])
  return (
    <>
      <Outlet />
      <ScrollRestoration getKey={(l) => (l.key === 'default' ? l.pathname + l.search : l.key)} />
      <Toaster position="top-center" theme={dark ? 'dark' : 'light'} closeButton offset={76} mobileOffset={{ top: 72 }}
        toastOptions={{ unstyled: true, classNames: { toast: 'flex w-full items-center gap-3 rounded-control bg-foreground text-background p-4 shadow-float', title: 'font-semibold', description: 'text-sm opacity-90', content: 'flex-1', actionButton: 'shrink-0 min-h-11 px-2 font-semibold underline underline-offset-4', closeButton: 'hidden' } }} />
    </>
  )
}
function Crash() {
  const error = useRouteError()
  // Un site mis à jour pendant la visite : les anciens fichiers n'existent plus, on recharge, au plus une fois par minute.
  useEffect(() => {
    if (/dynamically imported|module script|Importing a module/i.test(String(error)) && Date.now() - Number(sessionStorage.getItem('reloaded')) > 60_000) { sessionStorage.setItem('reloaded', String(Date.now())); location.reload() }
  }, [error])
  return <div className="wrap"><ErrorState error={error} retry={() => location.reload()} /></div>
}
const router = createBrowserRouter([{
  element: <Root />, errorElement: <Crash />,
  children: [
    { path: '/admin/*', element: <Suspense fallback={<Loading className="wrap" />}><Admin /></Suspense> },
    {
      element: <ShopLayout />,
      children: [
        { index: true, element: <Home /> }, { path: 'catalogue', element: <Catalog /> }, { path: 'article/:slug', element: <ProductPage /> }, { path: 'panier', element: <Cart /> },
        { path: 'favoris', element: <Favorites /> }, { path: 'connexion', element: <Login /> }, { path: 'inscription', element: <Register /> }, { path: 'mot-de-passe-oublie', element: <Forgot /> }, { path: 'nouveau-mot-de-passe/:token', element: <Reset /> },
        { path: 'mentions-legales', element: <LegalNotice /> }, { path: 'confidentialite', element: <Privacy /> },
        {
          element: <RequireUser />,
          children: [
            { path: 'precommande/:number', element: <Confirmation /> },
            { path: 'compte', element: <AccountLayout />, children: [{ index: true, element: <Orders /> }, { path: 'precommandes/:number', element: <OrderDetail /> }, { path: 'avis', element: <Reviews /> }, { path: 'notifications', element: <Notifications /> }, { path: 'profil', element: <Profile /> }] },
          ],
        },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
}])
void ready.then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode><QueryClientProvider client={queryClient}><Suspense fallback={null}><RouterProvider router={router} /></Suspense></QueryClientProvider></StrictMode>,
  ),
)
