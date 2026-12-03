'use client'

import React, { useState } from 'react'

interface PalateData {
  category: string
  color: string
  score: number
  notes: string[]
}

export default function PalateWheel({ data }: { data: PalateData[] }) {
  const [active, setActive] = useState<PalateData | null>(null)
  
  const size = 280
  const center = size / 2
  const radius = 100
  
  const totalScore = data.reduce((acc, curr) => acc + curr.score, 0)
  // Each slice's start angle and size, worked out before drawing.
  // Clamp below 360° — a full-circle segment (single category) would make
  // the arc's start and end points coincide, drawing a degenerate/invisible path.
  const slices = data.reduce<{ start: number; angle: number }[]>((acc, segment) => {
    const prev = acc[acc.length - 1]
    const start = prev ? prev.start + prev.angle : -90
    acc.push({ start, angle: totalScore ? Math.min((segment.score / totalScore) * 360, 359.99) : 0 })
    return acc
  }, [])

  if (totalScore === 0) return (
    <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-zinc-100 rounded-[3rem]">
      <p className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Log more coffees to unlock profiling</p>
    </div>
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
      {/* VISUALIZATION */}
      <div className="relative flex justify-center">
        <svg 
          width={size} 
          height={size} 
          viewBox={`0 0 ${size} ${size}`} 
          className="overflow-visible select-none drop-shadow-sm"
        >
          {data.map((segment, i) => {
            const { start: currentAngle, angle } = slices[i]
            const x1 = center + radius * Math.cos((Math.PI * currentAngle) / 180)
            const y1 = center + radius * Math.sin((Math.PI * currentAngle) / 180)
            const x2 = center + radius * Math.cos((Math.PI * (currentAngle + angle)) / 180)
            const y2 = center + radius * Math.sin((Math.PI * (currentAngle + angle)) / 180)
            
            const largeArcFlag = angle > 180 ? 1 : 0
            const d = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`
            
            const isActive = active?.category === segment.category

            return (
              <g 
                key={segment.category} 
                className="cursor-pointer"
                onMouseEnter={() => setActive(segment)}
                onMouseLeave={() => setActive(null)}
                onClick={() => setActive(active?.category === segment.category ? null : segment)}
              >
                <path 
                  d={d} 
                  fill={segment.color} 
                  className={`stroke-white stroke-[3px] transition-all duration-300 ease-out ${
                    isActive ? 'opacity-100 scale-[1.05]' : 'opacity-40 grayscale-[0.2]'
                  }`}
                  style={{ transformOrigin: 'center' }}
                />
              </g>
            )
          })}
          <circle cx={center} cy={center} r={radius * 0.35} fill="#FFF" className="pointer-events-none" />
        </svg>
      </div>

      {/* DISCOVERY PANEL */}
      <div className="w-full min-h-[180px] flex flex-col justify-center border-t lg:border-t-0 lg:border-l border-zinc-100 pt-8 lg:pt-0 lg:pl-12 overflow-hidden">
        {active ? (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500 overflow-hidden">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-300 italic">Category</span>
              <h3 className="text-3xl font-black italic uppercase tracking-tighter leading-none truncate" style={{ color: active.color }}>
                {active.category}
              </h3>
            </div>
            
            <div className="space-y-3">
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-300 italic">Bag Notes</span>
              <div className="flex flex-wrap gap-2 max-w-full">
                {active.notes.map((note) => (
                  <span 
                    key={note} 
                    className="px-3 py-1.5 bg-zinc-50 border border-zinc-100 rounded-lg text-[9px] font-black uppercase tracking-widest text-zinc-900 shadow-sm whitespace-nowrap"
                  >
                    {note}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center lg:text-left space-y-2 opacity-20">
             <h3 className="text-3xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
               Palate<br />Discovery
             </h3>
             <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400">
               Hover a segment to explore
             </p>
          </div>
        )}
      </div>
    </div>
  )
}