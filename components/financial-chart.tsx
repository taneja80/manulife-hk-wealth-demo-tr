"use client"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
type SeriesPoint = { year: string; stay: number; rebalance: number; protect: number }
function monteCarlo(start:number) {
 let seed=73421
 const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
 let paths=Array.from({length:1000},()=>start)
 return Array.from({length:6},(_,year)=>{if(year) paths=paths.map(value=>{const normal=Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random());return Math.max(0,value*(1+.05+.12*normal))});const sorted=[...paths].sort((a,b)=>a-b);return {year:String(new Date().getFullYear()+year),lower:sorted[100],rebalance:sorted[500],upper:sorted[900]}})
}
export function FinancialChart({monte=false,startAmount=4.28,series=[]}:{monte?:boolean;startAmount?:number;series?:SeriesPoint[]}) {
  const data = (monte ? monteCarlo(startAmount) : series) as Array<Record<string, string | number>>
  if (!data.length) {
    return <div className="chart-wrap flex items-center justify-center text-xs text-[#667080]">No projection data available.</div>
  }
  return (
    <div className="chart-wrap flex flex-col">
      <div className="flex-1 min-h-[190px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{top:12,right:16,left:-10,bottom:0}}>
            <CartesianGrid stroke="#edf0f1" strokeDasharray="3 3" vertical={false}/>
            <XAxis dataKey="year" tickLine={false} axisLine={false} tick={{fontSize:11,fill:'#839098'}}/>
            <YAxis tickLine={false} axisLine={false} tick={{fontSize:11,fill:'#839098'}} tickFormatter={v=>`$${v}M`} domain={[0,'auto']}/>
            <Tooltip formatter={(value)=>`HK$${Number(value).toFixed(2)}M`} contentStyle={{border:'1px solid #e2e6ea',borderRadius:4,fontSize:12}}/>
            {monte ? (
              <>
                <Line dataKey="upper" name="90th percentile" stroke="#06c7ba" strokeWidth={2} dot={false} strokeDasharray="5 4"/>
                <Line dataKey="rebalance" name="Median" stroke="#00a758" strokeWidth={3} dot={false}/>
                <Line dataKey="lower" name="10th percentile" stroke="#9aa6ae" strokeWidth={2} dot={false} strokeDasharray="5 4"/>
              </>
            ) : (
              <>
                <Line dataKey="stay" name="Path A: Hold & Rebalance" stroke="#839098" strokeWidth={2} dot={false}/>
                <Line dataKey="rebalance" name="Path B: Pivot 40%" stroke="#00a758" strokeWidth={3} dot={false}/>
                <Line dataKey="protect" name="Path C: Phased Exit" stroke="#06c7ba" strokeWidth={2} dot={false}/>
              </>
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-legend shrink-0">
        <span><i className="legend-green"/>{monte?'Median':'Path B: Pivot 40%'}</span>
        <span><i className="legend-teal"/>{monte?'90th percentile':'Path C: Phased Exit'}</span>
        <span><i className="legend-grey"/>{monte?'10th percentile':'Path A: Hold & Rebalance'}</span>
      </div>
    </div>
  )
}
