import { Dialog } from '@/components/ui/Dialog'
import { MediaEmbed } from './MediaEmbed'

export function TrailerDialog({ open, onClose, url }: { open: boolean; onClose: () => void; url: string }) {
  return (
    <Dialog open={open} onClose={onClose} title="Official trailer" wide>
      {url ? (
        <MediaEmbed url={url} title="Atomic Additions official trailer" autoPlay />
      ) : (
        <div className="grid aspect-video w-full place-items-center rounded-md border border-dashed border-line-strong bg-ink-950">
          <div className="text-center">
            <p className="font-display text-4xl font-semibold">Coming soon</p>
            <p className="mt-1 text-sm text-fg-faint">The trailer will appear here when it is ready.</p>
          </div>
        </div>
      )}
    </Dialog>
  )
}
