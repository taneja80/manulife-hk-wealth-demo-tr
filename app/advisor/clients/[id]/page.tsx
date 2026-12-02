import { AppShell } from '@/components/app-shell'
import { ClientWorkspace } from '@/components/client-workspace'
export default async function ClientPage({params}:{params:Promise<{id:string}>}){ const {id}=await params; return <AppShell><ClientWorkspace key={id} id={id}/></AppShell> }
