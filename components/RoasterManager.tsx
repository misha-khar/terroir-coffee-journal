'use client'

import { useState } from 'react'
import { deleteRoaster } from '@/app/actions'
import { Trash2, Loader2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// Define the Roaster interface to replace 'any'
interface Roaster {
  id: string;
  name: string;
  created_at: string;
}

interface RoasterManagerProps {
  initialRoasters: Roaster[];
}

export default function RoasterManager({ initialRoasters }: RoasterManagerProps) {
  const [roasters, setRoasters] = useState<Roaster[]>(initialRoasters)
  const [selectedRoaster, setSelectedRoaster] = useState<Roaster | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    if (!selectedRoaster) return
    setIsDeleting(true)
    
    const result = await deleteRoaster(selectedRoaster.id)
    
    if (result.success) {
      setRoasters(roasters.filter(r => r.id !== selectedRoaster.id))
    }
    
    setIsDeleting(false)
    setSelectedRoaster(null)
  }

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500">Global Roaster Registry</h3>
      
      {/* Scrollable Container */}
      <div className="h-[400px] overflow-y-auto border border-zinc-100 rounded-3xl bg-white no-scrollbar shadow-inner">
        {roasters.map((roaster) => (
          <div key={roaster.id} className="flex items-center justify-between p-6 border-b border-zinc-50 last:border-0 hover:bg-zinc-50 transition-colors">
            <div className="space-y-1">
              <p className="font-black italic uppercase tracking-tighter text-zinc-900">{roaster.name}</p>
              <p className="text-[11px] font-bold text-zinc-500 uppercase">
                Registered: {new Date(roaster.created_at).toLocaleDateString()}
              </p>
            </div>
            
            <button 
              onClick={() => setSelectedRoaster(roaster)}
              className="h-10 w-10 flex items-center justify-center rounded-xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all active:scale-95"
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>

      {/* Confirmation Modal */}
      <AlertDialog open={!!selectedRoaster} onOpenChange={(open) => !open && setSelectedRoaster(null)}>
        <AlertDialogContent className="rounded-[2.5rem] border-zinc-100 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-black italic uppercase tracking-tighter">Purge Roaster?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-500 font-medium">
              This will remove <span className="text-zinc-900 font-bold">{selectedRoaster?.name}</span> from the global autocomplete. 
              Existing journal entries using this name will NOT be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-2xl border-zinc-100 font-black uppercase text-[11px] tracking-widest">Keep</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              disabled={isDeleting}
              className="rounded-2xl bg-red-500 hover:bg-red-600 font-black uppercase text-[11px] tracking-widest"
            >
              {isDeleting ? <Loader2 className="animate-spin" size={14} /> : 'Purge from DB'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}