export type Status = 'EN_ATTENTE' | 'CONFIRMEE' | 'PRETE' | 'TERMINEE' | 'ANNULEE'
export type Mode = 'RETRAIT' | 'LIVRAISON'
export type Slot = { open: string; close: string } | null
export type Shop = {
  name: string | null; logo: string | null; slogan: string | null; about: string | null; address: string | null; mapUrl: string | null
  whatsapp: string | null; siteColor: string | null; buttonColor: string | null; hoursSet: boolean; photos: string[]
  socials: { label: string; url: string }[]; hours: Record<string, Slot>; sizeGuide: SizeRow[]; whatsappAuto?: boolean
}
export type SizeRow = { size: string; bust: string; waist: string; hips: string }
export type Quote = { lines: QuoteLine[]; total: number; readyOn: string | null }
export type User = {
  id: number; firstName: string; lastName: string; whatsapp: string; residence: string; role: 'CLIENT' | 'ADMIN'; locale: string
  prefStatus: boolean; prefNew: boolean; prefPromo: boolean
}
export type Category = { id: number; name: string; slug: string; image: string | null; position: number; count: number }
export type Product = {
  id: number; name: string; slug: string; description: string; price: number; sizes: string[]; images: string[]
  category: { id: number; name: string; slug: string }; prepDays: number | null; featured: boolean; active: boolean; createdAt: string; ordered?: number
}
export type Home = { featured: Product[]; recent: Product[]; categories: Category[]; testimonials: { id: number; firstName: string; text: string; rating: number }[] }
export type ProductPage = { items: Product[]; total: number; page: number; pages: number; sizes: string[] }
export type QuoteLine = { productId: number; quantity: number; size: string | null; issue: 'UNAVAILABLE' | 'SIZE' | null; sizes: string[]; name: string; slug: string; price: number; image: string | null; lineTotal: number }
export type Order = {
  id: number; number: string; mode: Mode; pickupAt: string | null; readyOn: string | null; address: string | null; note: string | null; total: number; status: Status
  createdAt: string; next: Status[]; whatsappUrl?: string | null; receiptUrl?: string; whatsappSentAt: string | null; code: string
  items: { id: number; productId: number | null; name: string; price: number; size: string | null; quantity: number; image: string | null; slug: string }[]
  history: { id: number; status: Status; author: string; createdAt: string }[]
  user: { id: number; firstName: string; lastName: string; whatsapp: string; residence: string }
}
export type Notif = { id: number; type: string; title: string; message: string; link: string | null; image: string | null; read: boolean; createdAt: string }
export type Paged<T> = { items: T[]; total: number; page: number; pages: number }
export type ReviewState = { allowed: boolean; reason: 'PENDING' | null; mine: { id: number; text: string; rating: number; status: Testimonial['status']; createdAt: string }[] }
export type Testimonial = { id: number; firstName: string; text: string; rating: number; status: 'EN_ATTENTE' | 'PUBLIE' | 'REFUSE'; createdAt: string }
