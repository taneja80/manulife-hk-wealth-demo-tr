import { AppShell } from '@/components/app-shell'
import { ClientPortal } from '@/components/client-portal'
export default async function PortalPage({searchParams}:{searchParams:Promise<{persona?:string}>}){ const {persona}=await searchParams; return <AppShell selectedId={persona}><ClientPortal key={persona} id={persona}/></AppShell> }
