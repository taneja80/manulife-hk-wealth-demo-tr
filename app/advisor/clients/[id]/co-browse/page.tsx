import { AppShell } from '@/components/app-shell'
import { CoBrowse } from '@/components/client-workspace'
export default async function CoBrowsePage({params}:{params:Promise<{id:string}>}){ const {id}=await params; return <AppShell><CoBrowse id={id}/></AppShell> }
