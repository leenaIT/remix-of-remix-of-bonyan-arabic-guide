import { Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LocationRow } from './LocationRow';
import { regulationUpdate } from '@/lib/regulation-update';
import type { DropdownProject } from '@/lib/project-dropdown';

// Each item title stays on one line so the list only breaks between items.
const affectedItems = regulationUpdate.affectedItems.map((item, index) => <span key={item.id}>{index > 0 && ' · '}<span className="whitespace-nowrap">{item.title}</span></span>);
const MAX_VISIBLE = 3;

/** Custom toast body for the demo regulation-update notice; presentation only, styled like the location search list. */
export function RegulationUpdateToast({ projects, onOpen, onClose }: { projects: DropdownProject[]; onOpen: (projectId: string) => void; onClose: () => void }) {
  const newest = projects[0];
  const visible = projects.slice(0, MAX_VISIBLE);
  const hidden = projects.length - visible.length;
  return <div dir="rtl" role="alert" className="regulation-update-notice glass pointer-events-auto w-[min(340px,calc(100vw-32px))] rounded-2xl bg-forest/95 p-2.5 text-ivory">
    <div className="border-b border-ivory/15 pb-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-ivory">{regulationUpdate.title}</h2>
        <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0 hover:bg-ivory/10" aria-label="إغلاق الإشعار" onClick={onClose}><X className="h-3.5 w-3.5" /></Button>
      </div>
    </div>
    <div className="my-2 space-y-1" role="list" aria-label="المشاريع المتأثرة">
      {visible.map(project => <div key={project.id} role="listitem">
        <LocationRow compact location={project.land} trailing={affectedItems} onClick={() => onOpen(project.id)} />
      </div>)}
      {hidden > 0 && <p className="px-2 text-[11px] text-ivory/55">+ {hidden} مشاريع أخرى</p>}
    </div>
    <div className="border-t border-ivory/15 pt-2">
      {newest && <Button className="h-8 w-full bg-olive text-xs text-ivory hover:bg-olive/80" onClick={() => onOpen(newest.id)}>
        <span className="flex items-center gap-2"><Sparkles className="h-4 w-4" />راجع مع وكيل بنيان</span>
      </Button>}
    </div>
  </div>;
}
